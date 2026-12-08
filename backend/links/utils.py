"""Small helpers: user-agent parsing, referrer naming, deterministic series."""

from urllib.parse import urlparse

# Base 30-day daily pattern from the UI mock data (sums to 2638).
# Seed series are scaled from this pattern so totals stay exact.
BASE_30_DAY_PATTERN = [
    41, 38, 52, 47, 63, 58, 71, 66, 59, 74,
    69, 82, 77, 88, 81, 93, 87, 96, 91, 104,
    98, 112, 107, 119, 113, 126, 121, 134, 129, 142,
]


def parse_device(user_agent: str) -> str:
    """Classify a user agent as mobile / tablet / desktop."""
    ua = (user_agent or "").lower()
    if "ipad" in ua or ("tablet" in ua and "mobile" not in ua):
        return "tablet"
    if "mobi" in ua or "android" in ua or "iphone" in ua:
        return "mobile"
    return "desktop"


def parse_browser(user_agent: str) -> str:
    """Best-effort browser name from a user agent string."""
    ua = (user_agent or "").lower()
    if "edg" in ua:
        return "Edge"
    if "opr" in ua or "opera" in ua:
        return "Opera"
    if "chrome" in ua and "chromium" not in ua:
        return "Chrome"
    if "firefox" in ua:
        return "Firefox"
    if "safari" in ua:
        return "Safari"
    return "Other"


def parse_referrer(request) -> str:
    """Friendly referrer name from the Referer header ('Direct' if none)."""
    raw = (request.META.get("HTTP_REFERER") or "").strip()
    if not raw:
        return "Direct"
    host = (urlparse(raw).hostname or "").lower()
    mapping = {
        "linkedin.com": "LinkedIn",
        "instagram.com": "Instagram",
        "github.com": "GitHub",
        "whatsapp.com": "WhatsApp",
        "google.com": "Google",
        "google.co.in": "Google",
        "x.com": "X",
        "twitter.com": "X",
        "facebook.com": "Facebook",
        "youtube.com": "YouTube",
    }
    for domain, name in mapping.items():
        if host == domain or host.endswith("." + domain):
            return name
    return host or "Direct"


def get_client_ip(request) -> str:
    """Client IP from X-Forwarded-For (first hop) or REMOTE_ADDR."""
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR", "")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR", "")


def scale_series(total: int, pattern: list[int] | None = None) -> list[int]:
    """Scale ``pattern`` to sum EXACTLY to ``total`` (deterministic).

    Largest-remainder rounding, identical to the mobile app's
    ``scaleSeries`` (app/src/data/mock.ts): floor every scaled value,
    then hand the leftover units to the entries with the largest
    fractional parts (ties broken by earliest index). Mock mode and
    API mode therefore produce the same daily series for the same link.
    """
    pattern = pattern or BASE_30_DAY_PATTERN
    base = sum(pattern)
    if total <= 0:
        return [0] * len(pattern)
    raw = [(total * p) / base for p in pattern]
    values = [int(v // 1) for v in raw]
    remainder = total - sum(values)
    order = sorted(range(len(pattern)), key=lambda i: (-(raw[i] - values[i]), i))
    k = 0
    while remainder > 0:
        values[order[k % len(order)]] += 1
        remainder -= 1
        k += 1
    return values


def distribute(total: int, weights: dict[str, int]) -> dict[str, int]:
    """Split ``total`` across named buckets in proportion to ``weights``.

    Exact, largest-remainder rounding — identical to the mobile app's
    ``scaleBreakdown`` (app/src/data/mock.ts), so seeded breakdowns
    match the mock breakdowns for the same link. Ties broken by the
    weights' insertion order.
    """
    base = sum(weights.values())
    if total <= 0 or base <= 0:
        return {k: 0 for k in weights}
    keys = list(weights)
    raw = {k: (total * weights[k]) / base for k in keys}
    out = {k: int(raw[k] // 1) for k in keys}
    remainder = total - sum(out.values())
    order = sorted(keys, key=lambda k: (-(raw[k] - out[k]), keys.index(k)))
    i = 0
    while remainder > 0:
        out[order[i % len(order)]] += 1
        remainder -= 1
        i += 1
    return out
