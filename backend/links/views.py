"""API views for ShortLink: auth, links, analytics, redirect, QR, export."""

import csv
import io
import secrets
from datetime import timedelta

import qrcode
from django.conf import settings
from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from django.contrib.auth.tokens import default_token_generator
from django.core.cache import cache
from django.core.mail import send_mail
from django.db import models
from django.db.models import Count, F, Sum
from django.http import HttpResponse
from django.shortcuts import get_object_or_404, render
from django.utils import timezone
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from rest_framework import generics, permissions, status
from rest_framework.authtoken.models import Token
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from .models import Click, Link, OtpCode, generate_short_code, hash_ip
from .serializers import (
    ClickRowSerializer,
    LinkCreateSerializer,
    LinkSerializer,
    LoginSerializer,
    PhoneRequestSerializer,
    PhoneVerifySerializer,
    RegisterSerializer,
)
from .utils import (
    get_client_ip,
    parse_browser,
    parse_device,
    parse_referrer,
)


# ---------------------------------------------------------------- auth ----
def _public_user(user: User) -> dict:
    return {
        "name": user.first_name or user.username,
        "email": user.email,
        "handle": user.last_name or (user.email.split("@")[0] if user.email else user.username),
    }


def _token_response(user: User) -> Response:
    token, _ = Token.objects.get_or_create(user=user)
    return Response({"token": token.key, "user": _public_user(user)})


@api_view(["GET"])
def me(request):
    """GET /api/auth/me — the signed-in user, so a reload keeps you logged in."""
    return Response({"user": _public_user(request.user)})


@api_view(["POST"])
@permission_classes([permissions.AllowAny])
def register(request):
    ser = RegisterSerializer(data=request.data)
    ser.is_valid(raise_exception=True)
    user = ser.save()
    return _token_response(user)


@api_view(["POST"])
@permission_classes([permissions.AllowAny])
def login(request):
    ser = LoginSerializer(data=request.data)
    ser.is_valid(raise_exception=True)
    user = authenticate(
        username=ser.validated_data["email"].lower(),
        password=ser.validated_data["password"],
    )
    if user is None:
        return Response({"detail": "Invalid email or password."},
                        status=status.HTTP_401_UNAUTHORIZED)
    return _token_response(user)


@api_view(["POST"])
def logout(request):
    Token.objects.filter(user=request.user).delete()
    return Response({"detail": "Signed out."})


@api_view(["DELETE"])
def delete_account(request):
    """Permanently remove the signed-in user and all cascade-owned data."""
    request.user.delete()
    return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(["PATCH"])
def profile(request):
    user = request.user
    name = str(request.data.get("name", "")).strip()
    email = str(request.data.get("email", "")).strip().lower()
    if len(name) < 2:
        return Response({"detail": "Enter your full name."},
                        status=status.HTTP_400_BAD_REQUEST)
    if "@" not in email:
        return Response({"detail": "Enter a valid email address."},
                        status=status.HTTP_400_BAD_REQUEST)
    if User.objects.filter(email__iexact=email).exclude(pk=user.pk).exists():
        return Response({"detail": "That email is already in use."},
                        status=status.HTTP_400_BAD_REQUEST)
    user.first_name = name
    user.email = email
    user.username = email
    user.last_name = str(request.data.get("handle", "")).strip()
    user.save(update_fields=["first_name", "last_name", "email", "username"])
    return Response({
        "user": {
            "name": user.first_name,
            "email": user.email,
            "handle": user.last_name or email.split("@")[0],
        }
    })


@api_view(["POST"])
def change_password(request):
    current = str(request.data.get("current_password", ""))
    new = str(request.data.get("new_password", ""))
    if not request.user.check_password(current):
        return Response({"detail": "The current password is incorrect."},
                        status=status.HTTP_400_BAD_REQUEST)
    if len(new) < 8:
        return Response(
            {"detail": "The new password must be at least 8 characters."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    request.user.set_password(new)
    request.user.save(update_fields=["password"])
    return Response({"detail": "Password changed."})


# -------------------------------------------------------- password reset ---
def _reset_rate_key(email: str) -> str:
    hour = timezone.now().strftime("%Y%m%d%H")
    return f"pw_reset:{email}:{hour}"


@api_view(["POST"])
@permission_classes([permissions.AllowAny])
def password_reset_request(request):
    """POST /api/auth/password/reset-request {email}.

    Always returns the same message so the endpoint cannot be used to find
    out which emails have an account. A real email is sent through Django's
    configured email backend; in DEBUG/TEST_OTP_MODE the uid + token are
    also returned so the flow can be tested locally without SMTP.
    """
    email = str(request.data.get("email", "")).strip().lower()
    if "@" not in email:
        return Response({"detail": "Enter a valid email address."},
                        status=status.HTTP_400_BAD_REQUEST)

    key = _reset_rate_key(email)
    count = cache.get(key, 0)
    if count >= 5:
        return Response({"detail": "Too many reset requests. Try again later."},
                        status=status.HTTP_429_TOO_MANY_REQUESTS)
    cache.set(key, count + 1, timeout=3600)

    payload = {
        "detail": "If an account exists for that email, a reset link has been sent."
    }
    user = User.objects.filter(email__iexact=email).first()
    if user is None:
        return Response(payload)

    uid = urlsafe_base64_encode(force_bytes(user.pk))
    token = default_token_generator.make_token(user)
    reset_url = f"{settings.FRONTEND_URL}/reset-password?uid={uid}&token={token}"
    body = (
        "Someone asked to reset the password for your ShortLink account.\n\n"
        f"Open this link to choose a new password:\n{reset_url}\n\n"
        "If you did not ask for this, you can ignore this email."
    )
    try:
        send_mail(
            "Reset your ShortLink password",
            body,
            settings.DEFAULT_FROM_EMAIL,
            [user.email],
            fail_silently=True,
        )
    except Exception:  # pragma: no cover - a mail outage must not leak anything
        pass

    if settings.DEBUG or settings.TEST_OTP_MODE:
        # Development only: lets the local app complete the flow without SMTP.
        payload.update({
            "dev_uid": uid,
            "dev_token": token,
            "dev_reset_url": reset_url,
            "test_mode": True,
            "note": "Test mode: this token is for development only.",
        })
    return Response(payload)


@api_view(["POST"])
@permission_classes([permissions.AllowAny])
def password_reset_confirm(request):
    """POST /api/auth/password/reset-confirm {uid, token, new_password}."""
    uidb64 = str(request.data.get("uid", "")).strip()
    token = str(request.data.get("token", "")).strip()
    new = str(request.data.get("new_password", ""))
    if len(new) < 8:
        return Response(
            {"detail": "The new password must be at least 8 characters."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    try:
        uid = force_str(urlsafe_base64_decode(uidb64))
        user = User.objects.filter(pk=uid).first()
    except (TypeError, ValueError, OverflowError):
        user = None
    if user is None or not default_token_generator.check_token(user, token):
        return Response(
            {"detail": "This reset link is invalid or has expired."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    user.set_password(new)
    user.save(update_fields=["password"])
    # A reset signs out every existing session.
    Token.objects.filter(user=user).delete()
    return Response({"detail": "Password updated. You can log in now."})


# ------------------------------------------------------------ phone OTP ---
def _otp_rate_key(phone: str) -> str:
    hour = timezone.now().strftime("%Y%m%d%H")
    return f"otp_request:{phone}:{hour}"


@api_view(["POST"])
@permission_classes([permissions.AllowAny])
def request_otp(request):
    ser = PhoneRequestSerializer(data=request.data)
    ser.is_valid(raise_exception=True)
    phone = ser.validated_data["phone"]

    key = _otp_rate_key(phone)
    count = cache.get(key, 0)
    if count >= settings.OTP_REQUESTS_PER_HOUR:
        return Response(
            {"detail": "Too many OTP requests. Try again later."},
            status=status.HTTP_429_TOO_MANY_REQUESTS,
        )
    cache.set(key, count + 1, timeout=3600)

    if settings.TEST_OTP_MODE:
        code = settings.TEST_OTP_CODE
    else:
        code = f"{secrets.randbelow(900000) + 100000:06d}"

    OtpCode.objects.create(
        phone=phone,
        code_hash=OtpCode.hash_code(code),
        expires_at=timezone.now() + timedelta(minutes=settings.OTP_EXPIRY_MINUTES),
    )

    payload = {"detail": "OTP sent.", "phone": phone}
    if settings.TEST_OTP_MODE:
        # Test mode only: the code is returned, clearly labelled.
        payload["test_mode"] = True
        payload["test_code"] = code
        payload["note"] = "Test mode: this code is for development only."
    return Response(payload)


@api_view(["POST"])
@permission_classes([permissions.AllowAny])
def verify_otp(request):
    ser = PhoneVerifySerializer(data=request.data)
    ser.is_valid(raise_exception=True)
    phone = ser.validated_data["phone"]
    code = ser.validated_data["code"]

    otp = (
        OtpCode.objects.filter(phone=phone, used=False)
        .order_by("-created_at")
        .first()
    )
    if otp is None:
        return Response({"detail": "No OTP requested for this phone."},
                        status=status.HTTP_400_BAD_REQUEST)
    if otp.is_expired():
        return Response({"detail": "OTP expired. Request a new one."},
                        status=status.HTTP_400_BAD_REQUEST)
    if otp.is_locked():
        return Response(
            {"detail": "Too many wrong attempts. Request a new OTP."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if otp.code_hash != OtpCode.hash_code(code):
        attempts_after = otp.attempts + 1
        otp.attempts = F("attempts") + 1
        otp.save(update_fields=["attempts"])
        remaining = settings.OTP_MAX_ATTEMPTS - attempts_after
        return Response(
            {"detail": f"Wrong OTP. {max(remaining, 0)} attempt(s) left."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    otp.used = True
    otp.save(update_fields=["used"])
    user, created = User.objects.get_or_create(
        username=phone,
        defaults={
            "first_name": ser.validated_data.get("name") or "",
            "email": "",
        },
    )
    if created and ser.validated_data.get("name"):
        user.first_name = ser.validated_data["name"]
        user.save(update_fields=["first_name"])
    return _token_response(user)


# ---------------------------------------------------------------- links ---
def _owner_links(request):
    return Link.objects.filter(owner=request.user)


def _check_link_create_rate(user: User) -> bool:
    """True when the user is still inside the 30/hour link-creation limit."""
    key = f"link_create:{user.id}:{timezone.now().strftime('%Y%m%d%H')}"
    count = cache.get(key, 0)
    if count >= settings.LINK_CREATE_PER_HOUR:
        return False
    cache.set(key, count + 1, timeout=3600)
    return True


class LinkListCreateView(generics.ListCreateAPIView):
    """GET /api/links/ — list (owner only, ?q= search, ?status=, ?ordering=).
    POST /api/links/ — create (custom alias, 409 on collision)."""

    def get_serializer_class(self):
        return LinkCreateSerializer if self.request.method == "POST" else LinkSerializer

    def get_queryset(self):
        qs = _owner_links(self.request)
        q = self.request.query_params.get("q", "").strip()
        if q:
            qs = qs.filter(
                models.Q(title__icontains=q)
                | models.Q(short_code__icontains=q)
                | models.Q(destination__icontains=q)
            )
        status_filter = self.request.query_params.get("status", "").strip().lower()
        if status_filter in ("active", "expired", "disabled"):
            qs = [link for link in qs if link.effective_status() == status_filter]
        ordering = self.request.query_params.get("ordering", "-created_at")
        if ordering.lstrip("-") in ("created_at", "clicks", "title"):
            if isinstance(qs, list):
                qs = sorted(qs, key=lambda l: getattr(l, ordering.lstrip("-")),
                            reverse=ordering.startswith("-"))
            else:
                qs = qs.order_by(ordering)
        return qs

    def create(self, request, *args, **kwargs):
        if not _check_link_create_rate(request.user):
            return Response(
                {"detail": "Link creation limit reached (30 per hour). Try again later."},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )
        ser = self.get_serializer(data=request.data)
        ser.is_valid(raise_exception=True)
        code = (ser.validated_data.get("short_code") or "").strip().lower()
        if code and Link.objects.filter(short_code=code).exists():
            return Response(
                {"detail": "This ending is already taken. Try another one."},
                status=status.HTTP_409_CONFLICT,
            )
        if not code:
            code = generate_short_code()
            while Link.objects.filter(short_code=code).exists():
                code = generate_short_code()
        link = ser.save(owner=request.user, short_code=code)
        return Response(LinkSerializer(link).data, status=status.HTTP_201_CREATED)


class LinkDetailView(generics.RetrieveUpdateDestroyAPIView):
    """GET / PATCH / DELETE /api/links/<code>/ — owner only (404 otherwise)."""

    serializer_class = LinkSerializer
    lookup_field = "short_code"
    lookup_url_kwarg = "code"

    def get_queryset(self):
        return _owner_links(self.request)


@api_view(["GET"])
def check_alias(request):
    """GET /api/links/check-alias/?code=xxx -> {"available": bool}.

    Accepts ``?alias=`` too — the mobile app sends ``alias``.
    """
    code = (
        request.query_params.get("alias")
        or request.query_params.get("code")
        or ""
    ).strip().lower()
    if not code:
        return Response({"available": False, "detail": "Provide a code to check."},
                        status=status.HTTP_400_BAD_REQUEST)
    return Response({"available": not Link.objects.filter(short_code=code).exists()})


# ------------------------------------------------------------ analytics ---
def _parse_range(request) -> int:
    raw = (request.query_params.get("range") or "30d").strip().lower()
    return {"7d": 7, "30d": 30, "90d": 90}.get(raw, 30)


def _daily_series(clicks_qs, days: int) -> list[dict]:
    """Daily click counts for the last ``days`` days (oldest first)."""
    today = timezone.now().date()
    start = today - timedelta(days=days - 1)
    counts = (
        clicks_qs.filter(clicked_at__date__gte=start)
        .values("clicked_at__date")
        .annotate(count=Count("id"))
    )
    by_day = {row["clicked_at__date"]: row["count"] for row in counts}
    return [
        {"date": (start + timedelta(days=i)).isoformat(),
         "clicks": by_day.get(start + timedelta(days=i), 0)}
        for i in range(days)
    ]


def _breakdown(clicks_qs, field: str) -> list[dict]:
    rows = (
        clicks_qs.values(field)
        .annotate(count=Count("id"))
        .order_by("-count")
    )
    return [{"name": row[field] or "Unknown", "clicks": row["count"]} for row in rows]


@api_view(["GET"])
def account_analytics(request):
    """GET /api/analytics/ — account totals + daily series (?range=7d|30d|90d)."""
    links = _owner_links(request)
    clicks_qs = Click.objects.filter(link__in=links)
    days = _parse_range(request)
    totals = links.aggregate(total=Sum("clicks"))["total"] or 0
    top_referrer = (
        clicks_qs.values("referrer")
        .annotate(count=Count("id"))
        .order_by("-count")
        .first()
    )
    return Response({
        "total_clicks": totals,
        "active_links": sum(1 for l in links if l.effective_status() == "active"),
        "expired_links": sum(1 for l in links if l.effective_status() == "expired"),
        "top_referrer": top_referrer["referrer"] if top_referrer else None,
        "top_referrer_clicks": top_referrer["count"] if top_referrer else 0,
        "series": _daily_series(clicks_qs, days),
    })


@api_view(["GET"])
def link_analytics(request, code):
    """GET /api/analytics/<code>/ — per-link analytics (?range=7d|30d|90d)."""
    link = get_object_or_404(_owner_links(request), short_code=code)
    clicks_qs = link.click_rows.all()
    days = _parse_range(request)
    series = _daily_series(clicks_qs, days)
    top_city = _breakdown(clicks_qs, "city")
    return Response({
        "short_code": link.short_code,
        "short_url": link.short_url,
        "title": link.title,
        "total_clicks": link.clicks,
        "unique_visitors": link.unique_visitors,
        "clicks_last_7d": sum(d["clicks"] for d in _daily_series(clicks_qs, 7)),
        "top_city": top_city[0]["name"] if top_city else None,
        "top_city_clicks": top_city[0]["clicks"] if top_city else 0,
        "series": series,
        "devices": _breakdown(clicks_qs, "device"),
        "browsers": _breakdown(clicks_qs, "browser"),
        "cities": top_city,
        "referrers": _breakdown(clicks_qs, "referrer"),
        "recent_clicks": ClickRowSerializer(
            clicks_qs.order_by("-clicked_at")[:8], many=True
        ).data,
    })


# ------------------------------------------- app-shape analytics endpoints
# The mobile app's api client (app/src/api/client.ts) expects these
# shapes when DATA_SOURCE = 'api'. They are thin views over the same
# helpers as the snake_case endpoints above — no separate logic.
def _app_breakdown(clicks_qs, field: str) -> list[dict]:
    """_breakdown() re-keyed to the app's {name, value} shape."""
    return [
        {"name": row["name"], "value": row["clicks"]}
        for row in _breakdown(clicks_qs, field)
    ]


@api_view(["GET"])
def link_analytics_app(request, code):
    """GET /api/links/<code>/analytics/ — per-link analytics, app shape.

    {daily_30: number[30], daily_90: number[90], clicks_7/30/90,
    devices/browsers/cities/referrers: [{name, value}],
    recent_clicks: [{time, city, device, browser, referrer}]}.
    """
    link = get_object_or_404(_owner_links(request), short_code=code)
    clicks_qs = link.click_rows.all()
    daily_30 = _daily_series(clicks_qs, 30)
    daily_90 = _daily_series(clicks_qs, 90)
    return Response({
        "daily_30": [d["clicks"] for d in daily_30],
        "daily_90": [d["clicks"] for d in daily_90],
        "clicks_7": sum(d["clicks"] for d in _daily_series(clicks_qs, 7)),
        "clicks_30": sum(d["clicks"] for d in daily_30),
        "clicks_90": sum(d["clicks"] for d in daily_90),
        "devices": _app_breakdown(clicks_qs, "device"),
        "browsers": _app_breakdown(clicks_qs, "browser"),
        "cities": _app_breakdown(clicks_qs, "city"),
        "referrers": _app_breakdown(clicks_qs, "referrer"),
        "recent_clicks": [
            {
                "time": f"{c.clicked_at.day} {c.clicked_at.strftime('%b, %H:%M')}",
                "city": c.city,
                "device": c.device,
                "browser": c.browser,
                "referrer": c.referrer,
            }
            for c in clicks_qs.order_by("-clicked_at")[:8]
        ],
    })


@api_view(["GET"])
def account_stats_app(request):
    """GET /api/analytics/account/ — account totals, app shape.

    {totalClicks, activeLinks, expiredLinks, topReferrer,
    topReferrerClicks, clicksLast7Days, uniqueVisitors}.
    """
    links = _owner_links(request)
    clicks_qs = Click.objects.filter(link__in=links)
    top_referrer = (
        clicks_qs.values("referrer")
        .annotate(count=Count("id"))
        .order_by("-count")
        .first()
    )
    return Response({
        "totalClicks": links.aggregate(total=Sum("clicks"))["total"] or 0,
        "activeLinks": sum(1 for l in links if l.effective_status() == "active"),
        "expiredLinks": sum(1 for l in links if l.effective_status() == "expired"),
        "topReferrer": top_referrer["referrer"] if top_referrer else None,
        "topReferrerClicks": top_referrer["count"] if top_referrer else 0,
        "clicksLast7Days": sum(
            d["clicks"] for d in _daily_series(clicks_qs, 7)),
        "uniqueVisitors": links.aggregate(total=Sum("unique_visitors"))["total"] or 0,
    })


def _parse_days(request) -> int:
    """?days=7|30|90, default 30."""
    try:
        days = int(request.query_params.get("days") or 30)
    except (TypeError, ValueError):
        return 30
    return days if days in (7, 30, 90) else 30


@api_view(["GET"])
def account_series_app(request):
    """GET /api/analytics/account-series/?days=30 — {series: number[]}.

    Account-wide daily clicks for the last ``days`` days (oldest first).
    """
    links = _owner_links(request)
    clicks_qs = Click.objects.filter(link__in=links)
    return Response({
        "series": [d["clicks"] for d in _daily_series(clicks_qs, _parse_days(request))],
    })


@api_view(["GET"])
def weekly_app(request):
    """GET /api/analytics/weekly/ — {weekly: [{day, clicks}]}.

    Last 7 calendar days ending today, labelled Mon..Sun.
    """
    links = _owner_links(request)
    clicks_qs = Click.objects.filter(link__in=links)
    today = timezone.now().date()
    series = _daily_series(clicks_qs, 7)
    return Response({
        "weekly": [
            {
                "day": (today - timedelta(days=6 - i)).strftime("%a"),
                "clicks": series[i]["clicks"],
            }
            for i in range(7)
        ],
    })


# ------------------------------------------------ redirect / QR / CSV ----
def redirect_link(request, code):
    """GET /r/<code>/ — 302 to destination, records a Click.

    Expired links get a friendly expired page (no redirect); disabled
    links get a 410-style page. City comes from a ``?city=`` hint only
    (used by tests); otherwise "Unknown" — no GeoIP dependency.
    """
    link = get_object_or_404(Link, short_code=code)
    if link.status == Link.Status.DISABLED:
        return render(request, "links/disabled.html", {"link": link}, status=410)
    if link.is_expired():
        return render(request, "links/expired.html", {"link": link}, status=200)

    ua = request.META.get("HTTP_USER_AGENT", "")
    ip = get_client_ip(request)
    ip_hash = hash_ip(ip) if ip else ""
    is_new_visitor = bool(ip_hash) and not Click.objects.filter(
        link=link, ip_hash=ip_hash
    ).exists()
    Click.objects.create(
        link=link,
        city=request.GET.get("city") or "Unknown",
        device=parse_device(ua),
        browser=parse_browser(ua),
        referrer=parse_referrer(request),
        ip_hash=ip_hash,
        user_agent=ua[:512],
    )
    updates = {"clicks": F("clicks") + 1}
    if is_new_visitor:
        updates["unique_visitors"] = F("unique_visitors") + 1
    Link.objects.filter(pk=link.pk).update(**updates)
    response = HttpResponse(status=302)
    response["Location"] = link.destination
    return response


@api_view(["GET"])
def link_qr(request, code):
    """GET /api/links/<code>/qr/ — PNG QR code for https://short.link/<code>."""
    link = get_object_or_404(_owner_links(request), short_code=code)
    img = qrcode.make(link.short_url)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return HttpResponse(buf.getvalue(), content_type="image/png")


@api_view(["GET"])
def link_export_csv(request, code):
    """GET /api/links/<code>/export.csv — CSV of that link's clicks."""
    link = get_object_or_404(_owner_links(request), short_code=code)
    response = HttpResponse(content_type="text/csv")
    response["Content-Disposition"] = f'attachment; filename="{code}-clicks.csv"'
    writer = csv.writer(response)
    writer.writerow(["clicked_at", "city", "device", "browser", "referrer"])
    for click in link.click_rows.order_by("-clicked_at"):
        writer.writerow([
            click.clicked_at.isoformat(), click.city, click.device,
            click.browser, click.referrer,
        ])
    return response
