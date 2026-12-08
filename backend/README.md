# ShortLink backend

Django 5.2 + Django REST Framework backend for ShortLink — short links with
click analytics. PostgreSQL + Redis in production config, but local dev and
tests run **without** a live Postgres/Redis: SQLite + in-memory cache by
default.

## Quick start

```bash
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env        # optional; defaults work out of the box
python manage.py migrate
python manage.py seed_demo  # demo user + 8 mock links (7,778 clicks)
python manage.py runserver  # http://127.0.0.1:8000
```

Demo login (seeded): `pawanriko@gmail.com` / password from `DEMO_PASSWORD`
env var, default `shortlink-demo-123`. Change it in production; the default
is a demo-only placeholder and is documented, not a real secret.

## Tests

```bash
python manage.py test
```

## API (all under `/api/`, JSON; token auth via `Authorization: Token <key>`)

| Endpoint | Description |
|---|---|
| `POST /api/auth/register` | `{email, password>=8, name}` → token |
| `POST /api/auth/login` | `{email, password}` → token |
| `POST /api/auth/logout` | Deletes the token |
| `POST /api/auth/phone/request-otp` | `{phone}` — max 5/hour per phone |
| `POST /api/auth/phone/verify-otp` | `{phone, code}` — 10-min expiry, max 5 attempts |
| `GET/POST /api/links/` | List (owner only; `?q=`, `?status=`, `?ordering=`) / create |
| `GET/PATCH/DELETE /api/links/<code>/` | Link detail (owner only, else 404) |
| `GET /api/links/check-alias/?code=xxx` | `{"available": bool}` |
| `GET /api/analytics/` | Account totals + daily series (`?range=7d\|30d\|90d`) |
| `GET /api/analytics/<code>/` | Per-link analytics |
| `GET /api/links/<code>/qr/` | PNG QR code for `https://short.link/<code>` |
| `GET /api/links/<code>/export.csv` | CSV of the link's clicks |
| `GET /r/<code>/` | 302 redirect to destination, records a Click |

Notes:

- Alias collision on create → `409 {"detail": "This ending is already taken. Try another one."}`
- Link creation is rate-limited to 30/hour per user (cache-backed; works
  with the dummy/locmem cache too).
- Expired links never redirect: `/r/<code>/` returns a friendly expired
  page; disabled links return a 410-style page.
- Clicks store a SHA-256 hash of the IP, never the raw IP; the API never
  exposes IPs. City is `"Unknown"` unless a `?city=` hint is passed (used
  by tests) — there is no GeoIP dependency.
- Phone OTP in test mode (`TEST_OTP_MODE=True`): `request-otp` returns the
  fixed code `"123456"`, clearly labelled `test_mode` in the response.
  In production mode a random 6-digit code is generated and **not**
  returned — wire an SMS provider in `request_otp`.

## Seed data

`python manage.py seed_demo` creates demo user Pawan Kumar
(`pawanriko@gmail.com`) and the exact 8 mock links from the UI prompt
(resume 2137, portfolio 1863, growly 941, github 1204, orchestrate 317,
cv 486, intro 672, dsa 158 — total 7,778). Click rows are generated so
every breakdown sums exactly: resume devices/browsers/cities/referrers
match the mock numbers, and each link's 30-day daily series sums exactly
to its click total. Re-running the command re-seeds cleanly.

Expiry dates are relative to seed time (active links expire in the
future, `dsa` is already expired) so the seed stays valid whenever it runs.

## Production config

Set in `.env` (see `.env.example`):

- `DATABASE_URL=postgres://user:pass@host:5432/dbname` — switches to Postgres.
- `REDIS_URL=redis://localhost:6379/0` — switches the cache to django-redis.
- `SECRET_KEY` — set a real one; `DEBUG=False`; `ALLOWED_HOSTS` accordingly.
- `TEST_OTP_MODE` — leave `False`.

Or use Docker Compose (Postgres + Redis + web):

```bash
docker compose up --build
```

The web container runs migrations, seeds the demo data, and serves on
`http://localhost:8000`.
