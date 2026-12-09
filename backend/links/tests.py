"""Tests for the ShortLink backend.

Run:  python manage.py test
"""

from datetime import timedelta

from django.contrib.auth.models import User
from django.core.cache import cache
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.authtoken.models import Token
from rest_framework.test import APIClient

from links.models import Click, Link, OtpCode
from links.seed import DEMO_EMAIL, seed_demo_data


def make_user(email: str, password: str = "password123") -> User:
    return User.objects.create_user(
        username=email, email=email, password=password, first_name="Test"
    )


def authed_client(user: User) -> APIClient:
    client = APIClient()
    token, _ = Token.objects.get_or_create(user=user)
    client.credentials(HTTP_AUTHORIZATION=f"Token {token.key}")
    return client


class AuthTests(TestCase):
    def test_register_returns_token(self):
        resp = self.client.post("/api/auth/register", {
            "email": "new@example.com", "password": "password123", "name": "New User",
        }, format="json")
        self.assertEqual(resp.status_code, 200)
        self.assertIn("token", resp.data)
        self.assertEqual(resp.data["user"]["email"], "new@example.com")
        self.assertTrue(User.objects.filter(email="new@example.com").exists())

    def test_register_rejects_short_password(self):
        resp = self.client.post("/api/auth/register", {
            "email": "short@example.com", "password": "short", "name": "Short",
        }, format="json")
        self.assertEqual(resp.status_code, 400)

    def test_register_rejects_duplicate_email(self):
        make_user("dup@example.com")
        resp = self.client.post("/api/auth/register", {
            "email": "dup@example.com", "password": "password123", "name": "Dup",
        }, format="json")
        self.assertEqual(resp.status_code, 400)

    def test_login_and_logout(self):
        make_user("login@example.com")
        resp = self.client.post("/api/auth/login", {
            "email": "login@example.com", "password": "password123",
        }, format="json")
        self.assertEqual(resp.status_code, 200)
        token = resp.data["token"]
        client = APIClient()
        client.credentials(HTTP_AUTHORIZATION=f"Token {token}")
        self.assertEqual(client.get("/api/links/").status_code, 200)
        self.assertEqual(client.post("/api/auth/logout").status_code, 200)
        self.assertEqual(client.get("/api/links/").status_code, 401)

    def test_login_wrong_password(self):
        make_user("wrong@example.com")
        resp = self.client.post("/api/auth/login", {
            "email": "wrong@example.com", "password": "nope-nope-nope",
        }, format="json")
        self.assertEqual(resp.status_code, 401)

    def test_delete_account_removes_user_and_owned_data(self):
        user = make_user("delete@example.com")
        Link.objects.create(
            owner=user, title="Delete me", short_code="delete-me",
            destination="https://example.com",
        )
        client = authed_client(user)
        self.assertEqual(client.delete("/api/auth/account").status_code, 204)
        self.assertFalse(User.objects.filter(pk=user.pk).exists())
        self.assertFalse(Link.objects.filter(short_code="delete-me").exists())

    def test_update_profile_and_change_password(self):
        user = make_user("profile@example.com")
        client = authed_client(user)
        resp = client.patch("/api/auth/profile", {
            "name": "Updated Name",
            "email": "updated@example.com",
            "handle": "updated",
        }, format="json")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data["user"]["handle"], "updated")
        user.refresh_from_db()
        self.assertEqual(user.first_name, "Updated Name")
        self.assertEqual(user.last_name, "updated")
        self.assertEqual(user.username, "updated@example.com")

        bad = client.post("/api/auth/password", {
            "current_password": "wrong-password",
            "new_password": "new-password-123",
        }, format="json")
        self.assertEqual(bad.status_code, 400)
        good = client.post("/api/auth/password", {
            "current_password": "password123",
            "new_password": "new-password-123",
        }, format="json")
        self.assertEqual(good.status_code, 200)
        user.refresh_from_db()
        self.assertTrue(user.check_password("new-password-123"))

    def test_unauthenticated_links_is_401(self):
        self.assertEqual(self.client.get("/api/links/").status_code, 401)

    def test_local_web_origin_receives_cors_header(self):
        resp = self.client.options(
            "/api/auth/login",
            HTTP_ORIGIN="http://127.0.0.1:4173",
            HTTP_ACCESS_CONTROL_REQUEST_METHOD="POST",
        )
        self.assertEqual(
            resp.headers.get("Access-Control-Allow-Origin"),
            "http://127.0.0.1:4173",
        )


@override_settings(TEST_OTP_MODE=True)
class OtpTests(TestCase):
    def setUp(self):
        cache.clear()

    def test_request_otp_test_mode_returns_labelled_code(self):
        resp = self.client.post("/api/auth/phone/request-otp",
                                {"phone": "+919876543210"}, format="json")
        self.assertEqual(resp.status_code, 200)
        self.assertTrue(resp.data["test_mode"])
        self.assertEqual(resp.data["test_code"], "123456")
        otp = OtpCode.objects.get(phone="+919876543210")
        self.assertNotEqual(otp.code_hash, "123456")  # only the hash is stored

    def test_verify_otp_creates_and_logs_in_user(self):
        self.client.post("/api/auth/phone/request-otp",
                         {"phone": "+919876543211"}, format="json")
        resp = self.client.post("/api/auth/phone/verify-otp", {
            "phone": "+919876543211", "code": "123456", "name": "Phone User",
        }, format="json")
        self.assertEqual(resp.status_code, 200)
        self.assertIn("token", resp.data)
        self.assertTrue(User.objects.filter(username="+919876543211").exists())
        self.assertTrue(OtpCode.objects.get(phone="+919876543211").used)

    def test_verify_otp_wrong_code(self):
        self.client.post("/api/auth/phone/request-otp",
                         {"phone": "+919876543212"}, format="json")
        resp = self.client.post("/api/auth/phone/verify-otp", {
            "phone": "+919876543212", "code": "000000",
        }, format="json")
        self.assertEqual(resp.status_code, 400)

    def test_verify_otp_expired(self):
        OtpCode.objects.create(
            phone="+919876543213",
            code_hash=OtpCode.hash_code("123456"),
            expires_at=timezone.now() - timedelta(minutes=1),
        )
        resp = self.client.post("/api/auth/phone/verify-otp", {
            "phone": "+919876543213", "code": "123456",
        }, format="json")
        self.assertEqual(resp.status_code, 400)
        self.assertIn("expired", resp.data["detail"].lower())

    def test_verify_otp_max_attempts(self):
        self.client.post("/api/auth/phone/request-otp",
                         {"phone": "+919876543214"}, format="json")
        for _ in range(5):
            resp = self.client.post("/api/auth/phone/verify-otp", {
                "phone": "+919876543214", "code": "000000",
            }, format="json")
            self.assertEqual(resp.status_code, 400)
        # Locked now: even the right code is refused.
        resp = self.client.post("/api/auth/phone/verify-otp", {
            "phone": "+919876543214", "code": "123456",
        }, format="json")
        self.assertEqual(resp.status_code, 400)
        self.assertIn("many", resp.data["detail"].lower())

    @override_settings(OTP_REQUESTS_PER_HOUR=2)
    def test_request_otp_rate_limited(self):
        for _ in range(2):
            self.assertEqual(self.client.post("/api/auth/phone/request-otp",
                             {"phone": "+919876543215"}, format="json").status_code, 200)
        resp = self.client.post("/api/auth/phone/request-otp",
                                {"phone": "+919876543215"}, format="json")
        self.assertEqual(resp.status_code, 429)


class LinkTests(TestCase):
    def setUp(self):
        cache.clear()
        self.user = make_user("owner@example.com")
        self.client = authed_client(self.user)
        self.other = make_user("other@example.com")
        self.other_client = authed_client(self.other)

    def _create(self, **overrides):
        payload = {"destination": "https://example.com/some-long-page",
                   "title": "Test link"}
        payload.update(overrides)
        return self.client.post("/api/links/", payload, format="json")

    def test_create_link_auto_code(self):
        resp = self._create()
        self.assertEqual(resp.status_code, 201)
        self.assertEqual(len(resp.data["short_code"]), 6)
        self.assertEqual(resp.data["short_url"],
                         f"https://short.link/{resp.data['short_code']}")
        self.assertEqual(resp.data["clicks"], 0)

    def test_create_link_custom_alias(self):
        resp = self._create(short_code="my-alias")
        self.assertEqual(resp.status_code, 201)
        self.assertEqual(resp.data["short_code"], "my-alias")

    def test_create_link_accepts_app_expiry_and_utm_fields(self):
        resp = self.client.post("/api/links/", {
            "destination": "https://example.com/campaign",
            "short_code": "campaign",
            "expires_at": "2027-01-31T23:59:59",
            "tags": ["launch", "social"],
            "utm_source": "linkedin",
            "utm_medium": "social",
            "utm_campaign": "january",
        }, format="json")
        self.assertEqual(resp.status_code, 201)
        link = Link.objects.get(short_code="campaign")
        self.assertEqual(link.tag_list(), ["launch", "social"])
        self.assertEqual(link.utm_source, "linkedin")
        self.assertEqual(link.utm_campaign, "january")
        self.assertIsNotNone(link.expires_at)

    def test_create_link_invalid_url(self):
        resp = self._create(destination="not-a-link")
        self.assertEqual(resp.status_code, 400)

    def test_create_link_invalid_alias_chars(self):
        resp = self._create(short_code="Bad_Alias!")
        self.assertEqual(resp.status_code, 400)

    def test_alias_collision_409(self):
        self.assertEqual(self._create(short_code="taken").status_code, 201)
        resp = self._create(short_code="taken")
        self.assertEqual(resp.status_code, 409)
        self.assertEqual(resp.data["detail"],
                         "This ending is already taken. Try another one.")

    def test_check_alias(self):
        self._create(short_code="taken2")
        resp = self.client.get("/api/links/check-alias/?code=taken2")
        self.assertEqual(resp.data, {"available": False})
        resp = self.client.get("/api/links/check-alias/?code=free-ending")
        self.assertEqual(resp.data, {"available": True})

    def test_link_crud(self):
        created = self._create(title="Original")
        code = created.data["short_code"]
        resp = self.client.get(f"/api/links/{code}/")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data["title"], "Original")
        resp = self.client.patch(f"/api/links/{code}/",
                                 {"title": "Renamed"}, format="json")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data["title"], "Renamed")
        resp = self.client.delete(f"/api/links/{code}/")
        self.assertEqual(resp.status_code, 204)
        self.assertEqual(self.client.get(f"/api/links/{code}/").status_code, 404)

    def test_list_search_and_status_filter(self):
        seed_demo_data()
        demo = User.objects.get(email=DEMO_EMAIL)
        client = authed_client(demo)
        resp = client.get("/api/links/?q=resume")
        codes = {row["short_code"] for row in resp.data}
        self.assertEqual(codes, {"resume", "cv"})
        resp = client.get("/api/links/?status=expired")
        self.assertEqual([row["short_code"] for row in resp.data], ["dsa"])
        resp = client.get("/api/links/?ordering=-clicks")
        self.assertEqual(resp.data[0]["short_code"], "resume")

    @override_settings(LINK_CREATE_PER_HOUR=2)
    def test_link_create_rate_limit(self):
        self.assertEqual(self._create().status_code, 201)
        self.assertEqual(self._create().status_code, 201)
        self.assertEqual(self._create().status_code, 429)

    def test_cross_user_isolation(self):
        created = self._create(short_code="private-link")
        code = created.data["short_code"]
        # Other user: detail, analytics, QR and CSV all 404.
        self.assertEqual(self.other_client.get(f"/api/links/{code}/").status_code, 404)
        self.assertEqual(self.other_client.get(f"/api/analytics/{code}/").status_code, 404)
        self.assertEqual(self.other_client.get(f"/api/links/{code}/qr/").status_code, 404)
        self.assertEqual(self.other_client.get(f"/api/links/{code}/export.csv").status_code, 404)
        # ...and the link never appears in their list.
        resp = self.other_client.get("/api/links/")
        self.assertNotIn(code, [row["short_code"] for row in resp.data])

    def test_redirect_records_click(self):
        created = self._create(short_code="click-me")
        code = created.data["short_code"]
        ua = ("Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 "
              "(KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36")
        resp = self.client.get(
            f"/r/{code}/?city=Delhi",
            HTTP_USER_AGENT=ua,
            HTTP_REFERER="https://www.linkedin.com/in/pawanriko",
        )
        self.assertEqual(resp.status_code, 302)
        self.assertEqual(resp["Location"], "https://example.com/some-long-page")
        link = Link.objects.get(short_code=code)
        self.assertEqual(link.clicks, 1)
        self.assertEqual(link.unique_visitors, 1)
        click = Click.objects.get(link=link)
        self.assertEqual(click.city, "Delhi")
        self.assertEqual(click.device, "mobile")
        self.assertEqual(click.browser, "Chrome")
        self.assertEqual(click.referrer, "LinkedIn")
        self.assertTrue(click.ip_hash)
        # Same IP again: clicks +1, unique visitors unchanged.
        self.client.get(f"/r/{code}/", HTTP_USER_AGENT=ua)
        link.refresh_from_db()
        self.assertEqual(link.clicks, 2)
        self.assertEqual(link.unique_visitors, 1)

    def test_redirect_without_trailing_slash_counts_in_one_hop(self):
        self._create(short_code="no-slash")
        resp = self.client.get("/r/no-slash")
        # Redirect straight to the destination: no APPEND_SLASH 301 first.
        self.assertEqual(resp.status_code, 302)
        self.assertEqual(resp["Location"], "https://example.com/some-long-page")
        self.assertEqual(Link.objects.get(short_code="no-slash").clicks, 1)

    def test_expired_link_shows_expired_page_not_redirect(self):
        link = Link.objects.create(
            owner=self.user, title="Old", short_code="old-link",
            destination="https://example.com/old",
            expires_at=timezone.now() - timedelta(days=1),
        )
        resp = self.client.get("/r/old-link/")
        self.assertEqual(resp.status_code, 200)
        self.assertIn(b"expired", resp.content.lower())
        self.assertEqual(Click.objects.filter(link=link).count(), 0)
        self.assertEqual(Link.objects.get(pk=link.pk).clicks, 0)

    def test_disabled_link_returns_410(self):
        Link.objects.create(
            owner=self.user, title="Off", short_code="off-link",
            destination="https://example.com/off", status="disabled",
        )
        resp = self.client.get("/r/off-link/")
        self.assertEqual(resp.status_code, 410)
        self.assertIn(b"unavailable", resp.content.lower())

    def test_qr_returns_png(self):
        self._create(short_code="qr-link")
        resp = self.client.get("/api/links/qr-link/qr/")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp["Content-Type"], "image/png")
        self.assertTrue(resp.content.startswith(b"\x89PNG"))

    def test_export_csv(self):
        self._create(short_code="csv-link")
        self.client.get("/r/csv-link/?city=Delhi")
        resp = self.client.get("/api/links/csv-link/export.csv")
        self.assertEqual(resp.status_code, 200)
        text = resp.content.decode()
        self.assertTrue(text.startswith("clicked_at,city,device,browser,referrer"))
        self.assertIn("Delhi", text)
        self.assertNotIn("127.0.0.1", text)  # raw IPs never leak


class AnalyticsTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        seed_demo_data()
        cls.demo = User.objects.get(email=DEMO_EMAIL)
        # NOTE: named `api`, not `client` — TestCase overwrites self.client
        # with a plain Django test client in setUp().
        cls.api = authed_client(cls.demo)

    def test_seed_totals(self):
        links = Link.objects.filter(owner=self.demo)
        self.assertEqual(links.count(), 8)
        self.assertEqual(sum(l.clicks for l in links), 7778)
        self.assertEqual(Click.objects.filter(link__in=links).count(), 7778)

    def test_account_analytics_totals(self):
        resp = self.api.get("/api/analytics/?range=30d")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data["total_clicks"], 7778)
        self.assertEqual(resp.data["active_links"], 7)
        self.assertEqual(resp.data["expired_links"], 1)
        self.assertEqual(resp.data["top_referrer"], "LinkedIn")
        self.assertEqual(sum(d["clicks"] for d in resp.data["series"]), 7778)

    def test_resume_breakdowns_sum_to_2137(self):
        resp = self.api.get("/api/analytics/resume/?range=30d")
        self.assertEqual(resp.status_code, 200)
        data = resp.data
        self.assertEqual(data["total_clicks"], 2137)
        self.assertEqual(data["unique_visitors"], 1486)
        self.assertEqual(data["top_city"], "Delhi")
        self.assertEqual(data["top_city_clicks"], 486)
        self.assertEqual(
            {d["name"]: d["clicks"] for d in data["devices"]},
            {"mobile": 1312, "desktop": 701, "tablet": 124})
        self.assertEqual(
            {d["name"]: d["clicks"] for d in data["browsers"]},
            {"Chrome": 1244, "Safari": 464, "Firefox": 201, "Edge": 152, "Other": 76})
        self.assertEqual(
            {d["name"]: d["clicks"] for d in data["cities"]},
            {"Delhi": 486, "Mumbai": 351, "Bengaluru": 264, "Pune": 197,
             "Jaipur": 138, "Hyderabad": 121, "Chennai": 104, "Other": 476})
        self.assertEqual(
            {d["name"]: d["clicks"] for d in data["referrers"]},
            {"LinkedIn": 812, "Instagram": 463, "Direct": 371, "GitHub": 204,
             "WhatsApp": 157, "Google": 93, "X": 37})
        for key in ("devices", "browsers", "cities", "referrers"):
            self.assertEqual(sum(d["clicks"] for d in data[key]), 2137, key)

    def test_30d_series_sums_to_link_total(self):
        for code, total in [("resume", 2137), ("portfolio", 1863), ("growly", 941),
                            ("github", 1204), ("orchestrate", 317), ("cv", 486),
                            ("intro", 672), ("dsa", 158)]:
            resp = self.api.get(f"/api/analytics/{code}/?range=30d")
            self.assertEqual(resp.status_code, 200, code)
            self.assertEqual(len(resp.data["series"]), 30)
            self.assertEqual(sum(d["clicks"] for d in resp.data["series"]),
                             total, code)
            # 7-day KPI equals the sum of the last 7 days of the series.
            self.assertEqual(resp.data["clicks_last_7d"],
                             sum(d["clicks"] for d in resp.data["series"][-7:]), code)

    def test_90d_series_contains_the_30d_total(self):
        resp = self.api.get("/api/analytics/resume/?range=90d")
        self.assertEqual(len(resp.data["series"]), 90)
        self.assertEqual(sum(d["clicks"] for d in resp.data["series"]), 2137)

    def test_analytics_cross_user_404(self):
        other = authed_client(make_user("peek@example.com"))
        self.assertEqual(other.get("/api/analytics/resume/").status_code, 404)

    def test_recent_clicks_shape(self):
        resp = self.api.get("/api/analytics/resume/?range=30d")
        recent = resp.data["recent_clicks"]
        self.assertEqual(len(recent), 8)
        self.assertNotIn("ip", recent[0])
        self.assertNotIn("ip_hash", recent[0])


class AppShapeAnalyticsTests(TestCase):
    """App-shape endpoints the mobile api client calls in API mode
    (app/src/api/client.ts). These must exist and return exactly the
    shapes the client reads, or flipping DATA_SOURCE to 'api' breaks
    analytics, the dashboard and the alias check.
    """

    @classmethod
    def setUpTestData(cls):
        seed_demo_data()
        cls.demo = User.objects.get(email=DEMO_EMAIL)
        cls.api = authed_client(cls.demo)

    def test_link_analytics_app_shape(self):
        resp = self.api.get("/api/links/resume/analytics/")
        self.assertEqual(resp.status_code, 200)
        data = resp.data
        self.assertEqual(len(data["daily_30"]), 30)
        self.assertEqual(len(data["daily_90"]), 90)
        self.assertEqual(sum(data["daily_30"]), 2137)
        self.assertEqual(sum(data["daily_90"]), 2137)
        self.assertEqual(data["clicks_30"], 2137)
        self.assertEqual(data["clicks_90"], 2137)
        self.assertEqual(
            data["clicks_7"], sum(data["daily_30"][-7:]))
        self.assertEqual(data["daily_90"][:60], [0] * 60)
        self.assertEqual(data["daily_90"][60:], data["daily_30"])
        for key in ("devices", "browsers", "cities", "referrers"):
            self.assertEqual(
                sum(d["value"] for d in data[key]), 2137, key)
        self.assertEqual(len(data["recent_clicks"]), 8)
        row = data["recent_clicks"][0]
        self.assertEqual(
            set(row), {"time", "city", "device", "browser", "referrer"})
        self.assertNotIn("ip", row)

    def test_link_analytics_app_cross_user_404(self):
        other = authed_client(make_user("peek2@example.com"))
        self.assertEqual(
            other.get("/api/links/resume/analytics/").status_code, 404)

    def test_account_stats_app_shape(self):
        resp = self.api.get("/api/analytics/account/")
        self.assertEqual(resp.status_code, 200)
        data = resp.data
        self.assertEqual(data["totalClicks"], 7778)
        self.assertEqual(data["activeLinks"], 7)
        self.assertEqual(data["expiredLinks"], 1)
        self.assertEqual(data["topReferrer"], "LinkedIn")
        # Account-wide LinkedIn count from the seeded Click rows
        # (per-link resume proportions summed across all 8 links).
        links = Link.objects.filter(owner=self.demo)
        self.assertEqual(
            data["topReferrerClicks"],
            Click.objects.filter(link__in=links, referrer="LinkedIn").count())
        # 7-day KPI equals the last 7 days of the account 30-day series.
        series = self.api.get("/api/analytics/?range=30d").data["series"]
        self.assertEqual(
            data["clicksLast7Days"],
            sum(d["clicks"] for d in series[-7:]))
        self.assertEqual(data["uniqueVisitors"], 1486 + 1291 + 673 + 864
                         + 241 + 352 + 431 + 117)

    def test_account_series_app_shape(self):
        resp = self.api.get("/api/analytics/account-series/?days=30")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(len(resp.data["series"]), 30)
        self.assertEqual(sum(resp.data["series"]), 7778)
        resp = self.api.get("/api/analytics/account-series/?days=90")
        self.assertEqual(len(resp.data["series"]), 90)
        self.assertEqual(sum(resp.data["series"]), 7778)

    def test_weekly_app_shape(self):
        resp = self.api.get("/api/analytics/weekly/")
        self.assertEqual(resp.status_code, 200)
        weekly = resp.data["weekly"]
        self.assertEqual(len(weekly), 7)
        # Weekly bars sum to the 7-day KPI and to the last 7 days of the
        # account 30-day series (no stale hardcoded total).
        series = self.api.get("/api/analytics/?range=30d").data["series"]
        last7 = sum(d["clicks"] for d in series[-7:])
        self.assertEqual(sum(w["clicks"] for w in weekly), last7)
        self.assertEqual(
            self.api.get("/api/analytics/account/").data["clicksLast7Days"],
            last7)
        days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
        self.assertTrue(all(w["day"] in days for w in weekly))
        self.assertEqual(
            weekly[-1]["day"], timezone.now().date().strftime("%a"))

    def test_check_alias_accepts_alias_param(self):
        resp = self.api.get("/api/links/check-alias/?alias=resume")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data["available"], False)
        resp = self.api.get("/api/links/check-alias/?alias=brand-new-alias")
        self.assertEqual(resp.data["available"], True)
        resp = self.api.get("/api/links/check-alias/?code=resume")
        self.assertEqual(resp.data["available"], False)

@override_settings(
    DEBUG=True,
    EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
)
class SessionAndPasswordResetTests(TestCase):
    def setUp(self):
        cache.clear()
        self.user = make_user("reset@example.com", "oldpassword123")
        self.api = authed_client(self.user)

    def test_me_requires_token_and_returns_user(self):
        self.assertEqual(self.client.get("/api/auth/me").status_code, 401)
        resp = self.api.get("/api/auth/me")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data["user"]["email"], "reset@example.com")

    def test_reset_request_is_generic_for_unknown_email(self):
        resp = self.client.post("/api/auth/password/reset-request",
                                {"email": "nobody@example.com"}, format="json")
        self.assertEqual(resp.status_code, 200)
        self.assertIn("If an account exists", resp.data["detail"])
        self.assertNotIn("dev_token", resp.data)

    def test_reset_request_and_confirm_change_password(self):
        resp = self.client.post("/api/auth/password/reset-request",
                                {"email": "reset@example.com"}, format="json")
        self.assertEqual(resp.status_code, 200)
        self.assertIn("dev_token", resp.data)
        uid, token = resp.data["dev_uid"], resp.data["dev_token"]

        # The real frontend route is included for the email.
        self.assertIn("/reset-password?uid=", resp.data["dev_reset_url"])

        bad = self.client.post("/api/auth/password/reset-confirm", {
            "uid": uid, "token": "wrong-token", "new_password": "newpassword123",
        }, format="json")
        self.assertEqual(bad.status_code, 400)
        self.assertEqual(self.api.get("/api/auth/me").status_code, 200)

        ok = self.client.post("/api/auth/password/reset-confirm", {
            "uid": uid, "token": token, "new_password": "newpassword123",
        }, format="json")
        self.assertEqual(ok.status_code, 200)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password("newpassword123"))
        # All tokens were revoked by the reset.
        self.assertEqual(self.api.get("/api/auth/me").status_code, 401)
        login = self.client.post("/api/auth/login", {
            "email": "reset@example.com", "password": "newpassword123",
        }, format="json")
        self.assertEqual(login.status_code, 200)

        # The token is single-use: the same link now fails.
        again = self.client.post("/api/auth/password/reset-confirm", {
            "uid": uid, "token": token, "new_password": "anotherpass123",
        }, format="json")
        self.assertEqual(again.status_code, 400)

    def test_login_succeeds_even_with_stale_token_header(self):
        # A revoked/garbage token must not block the public login endpoint:
        # otherwise a client holding a dead token could never sign in again.
        resp = self.client.post(
            "/api/auth/login",
            {"email": "reset@example.com", "password": "oldpassword123"},
            format="json",
            HTTP_AUTHORIZATION="Token deadbeefdeadbeef",
        )
        self.assertEqual(resp.status_code, 200)
        # ...while a protected endpoint still rejects the bogus token.
        resp = self.client.get(
            "/api/auth/me", HTTP_AUTHORIZATION="Token deadbeefdeadbeef"
        )
        self.assertEqual(resp.status_code, 401)

    def test_reset_confirm_rejects_short_password(self):
        resp = self.client.post("/api/auth/password/reset-confirm", {
            "uid": "abc", "token": "def", "new_password": "short",
        }, format="json")
        self.assertEqual(resp.status_code, 400)
