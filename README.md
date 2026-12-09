# ShortLink — Short links with analytics

Shorten long links, track every click (time, device, city, referrer, browser),
and see it all on a clean dashboard. React Native (Expo) Android app +
Django + DRF backend. Built overnight, 8 Dec 2026.

- **Repo:** `pawanriko/shortlink` (private)
- **Release:** `v1.1.0`
- **App:** `app/` — Expo SDK 58, TypeScript, expo-router
- **Backend:** `backend/` — Django 5.2 + DRF, PostgreSQL + Redis (SQLite + dummy cache for local dev)
- **Web preview:** `cd app && npm run export:web` (static export in `app/dist/`)

## Quickstart

### App (mock data — works with no backend)

```bash
cd app
npm install
npx expo start        # press w for web, or scan the QR in Expo Go
```

### Backend

```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_demo
python manage.py runserver   # http://127.0.0.1:8000
python manage.py test        # 44 tests
```

### One config switch: mock data -> real API

Set `EXPO_PUBLIC_DATA_SOURCE=api` and `EXPO_PUBLIC_API_URL` to the backend
URL at build/run time. Every screen talks to `src/api/client.ts` only; no
screen imports mock data directly. Without these variables the app uses its
fully offline mock mode.

## Mock data (single source of truth: `app/src/data/mock.ts`)

8 links, 7,778 total clicks. Top link `resume` — 2,137 clicks. Every
breakdown group and every chart series sums exactly to its link total
(verified by `npm run verify` in `app/`): 30-day series sums to the link
total, the 7-day KPI is the sum of the last 7 days, the 90-day series has
exactly 90 points whose sum equals the 90-day KPI.

## APK

`app/android/app/build/outputs/apk/debug/app-debug.apk` — built with a
local Gradle build from the prebuilt `android/` project
(`npx expo prebuild --platform android`). Install on any Android phone
and open it; no account needed.

## Notes / known limits

- Phone OTP runs in **test mode** by default (OTP `123456`, clearly
  labelled in the UI). Flip the config switch in `app/src/config.ts` /
  backend `TEST_OTP_MODE=False` and wire Firebase Phone Auth for real SMS.
- Binary image assets and the Gradle wrapper are included, so a clean clone
  can build the web bundle and Android app after installing dependencies.
- Hero heading is solid colour on native (no text gradient primitive in
  React Native); chart values print inline above bars instead of hover
  tooltips. See `app/DECISIONS.md`.
