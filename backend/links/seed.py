"""Demo seed data — the exact 8 mock links from the UI prompt.

Totals sum to 7,778. Resume breakdowns sum exactly to 2,137.
Daily series: a deterministic 30-day series per link whose 30-day slice
sums EXACTLY to that link's click total (scaled from the mock pattern,
remainder fixed on the last day); days 31-90 of the 90-day window are 0,
so the 7-day KPI always equals the sum of the last 7 days of the series.

Expiry dates are relative to seed time (mock dates were Dec 2026) so the
seed stays valid whenever it runs: active links expire in the future,
``dsa`` is already expired.
"""

import hashlib
import random
from datetime import datetime, timedelta

from django.contrib.auth.models import User
from django.db import transaction
from django.utils import timezone

from .models import Click, Link
from .utils import distribute, scale_series

DEMO_EMAIL = "pawanriko@gmail.com"
DEMO_NAME = "Pawan Kumar"
DEFAULT_DEMO_PASSWORD = "shortlink-demo-123"

# Resume breakdowns from the UI prompt — these must sum to 2137 exactly.
RESUME_DEVICES = {"mobile": 1312, "desktop": 701, "tablet": 124}
RESUME_BROWSERS = {"Chrome": 1244, "Safari": 464, "Firefox": 201, "Edge": 152, "Other": 76}
RESUME_CITIES = {
    "Delhi": 486, "Mumbai": 351, "Bengaluru": 264, "Pune": 197,
    "Jaipur": 138, "Hyderabad": 121, "Chennai": 104, "Other": 476,
}
RESUME_REFERRERS = {
    "LinkedIn": 812, "Instagram": 463, "Direct": 371, "GitHub": 204,
    "WhatsApp": 157, "Google": 93, "X": 37,
}

# (title, short_code, destination, clicks, unique_visitors,
#  created date, expires in days from now (None = never), tags, status)
MOCK_LINKS = [
    ("Resume", "resume", "https://www.linkedin.com/in/pawanriko",
     2137, 1486, "2026-11-14", 6, ["resume", "jobs"], "active"),
    ("Portfolio", "portfolio", "https://pawanriko.github.io/portfolio",
     1863, 1291, "2026-11-18", None, ["portfolio"], "active"),
    ("Growly habit tracker", "growly", "https://growly-seven-pi.vercel.app",
     941, 673, "2026-12-04", 26, ["project", "saas"], "active"),
    ("GitHub profile", "github", "https://github.com/pawanriko",
     1204, 864, "2026-11-09", None, ["code"], "active"),
    ("Orchestrate hackathon", "orchestrate", "https://www.hackerrank.com/orchestrate",
     317, 241, "2026-12-06", 5, ["hackathon"], "active"),
    ("Resume PDF", "cv", "https://example.com/pawan-kumar-resume.pdf",
     486, 352, "2026-11-21", 13, ["resume"], "active"),
    ("Intro video", "intro", "https://www.youtube.com/watch?v=demo-placeholder",
     672, 431, "2026-11-27", None, ["video"], "active"),
    ("DSA practice sheet", "dsa", "https://example.com/dsa-sheet",
     158, 117, "2026-11-11", -1, ["study"], "expired"),
]


def _expand(counts: dict, rng: random.Random) -> list:
    """Expand {value: count} into a shuffled list with exactly those counts."""
    values = [v for v, n in counts.items() for _ in range(n)]
    rng.shuffle(values)
    return values


def _seed_link_clicks(link: Link, total: int, unique_visitors: int, now) -> None:
    """Create exactly ``total`` Click rows for ``link``.

    - Daily counts follow scale_series(total): the 30-day slice sums to total.
    - Device/browser/city/referrer splits use the resume proportions
      (exact for resume itself).
    - Exactly ``unique_visitors`` distinct ip hashes are used.
    """
    rng = random.Random(f"shortlink-seed-{link.short_code}")
    series = scale_series(total)  # 30 values, oldest -> newest
    devices = _expand(distribute(total, RESUME_DEVICES), rng)
    browsers = _expand(distribute(total, RESUME_BROWSERS), rng)
    cities = _expand(distribute(total, RESUME_CITIES), rng)
    referrers = _expand(distribute(total, RESUME_REFERRERS), rng)

    rows: list[Click] = []
    idx = 0
    today = now.date()
    for day_offset, day_count in enumerate(series):
        # day_offset 0 is 29 days ago, 29 is today
        day = today - timedelta(days=29 - day_offset)
        for _ in range(day_count):
            when = datetime(day.year, day.month, day.day,
                            rng.randrange(24), rng.randrange(60), rng.randrange(60))
            when = timezone.make_aware(when)
            ip_hash = hashlib.sha256(
                f"{link.short_code}-visitor-{idx % unique_visitors}".encode()
            ).hexdigest()
            rows.append(Click(
                link=link,
                clicked_at=when,
                city=cities[idx],
                device=devices[idx],
                browser=browsers[idx],
                referrer=referrers[idx],
                ip_hash=ip_hash,
                user_agent="",
            ))
            idx += 1
    assert idx == total, f"{link.short_code}: built {idx} clicks, expected {total}"
    Click.objects.bulk_create(rows, batch_size=1000)


@transaction.atomic
def seed_demo_data(password: str = DEFAULT_DEMO_PASSWORD) -> dict:
    """Seed (or re-seed) the demo user and the 8 mock links. Returns a summary."""
    user, _ = User.objects.update_or_create(
        username=DEMO_EMAIL,
        defaults={"email": DEMO_EMAIL, "first_name": DEMO_NAME},
    )
    user.set_password(password)
    user.save()

    # Re-seeding wipes the demo user's old links/clicks first.
    Link.objects.filter(owner=user).delete()
    now = timezone.now()
    total_clicks = 0
    for title, code, dest, clicks, uniques, created, expires_days, tags, status in MOCK_LINKS:
        created_at = timezone.make_aware(datetime.fromisoformat(created))
        expires_at = None
        if expires_days is not None:
            expires_at = now + timedelta(days=expires_days)
        link = Link.objects.create(
            owner=user,
            title=title,
            short_code=code,
            destination=dest,
            clicks=clicks,
            unique_visitors=uniques,
            created_at=created_at,
            expires_at=expires_at,
            tags=", ".join(tags),
            status=status,
        )
        _seed_link_clicks(link, clicks, uniques, now)
        total_clicks += clicks

    return {
        "user": DEMO_EMAIL,
        "links": len(MOCK_LINKS),
        "total_clicks": total_clicks,
    }
