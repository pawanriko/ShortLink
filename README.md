<h1 align="center">🔗 ShortLink — Short links with analytics</h1>

<p align="center"><b>Short links that show you every click</b> — time, device, city, referrer and browser, on one clean dashboard.</p>

<p align="center">
  <img src="https://img.shields.io/badge/Expo%20SDK%2058-000020?style=for-the-badge&logo=expo&logoColor=white" alt="Expo SDK 58">
  <img src="https://img.shields.io/badge/React%20Native-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React Native">
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/Django-092E20?style=for-the-badge&logo=django&logoColor=white" alt="Django">
  <img src="https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL">
  <img src="https://img.shields.io/badge/Redis-DC382D?style=for-the-badge&logo=redis&logoColor=white" alt="Redis">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-yellow?style=for-the-badge" alt="MIT License"></a>
  <a href="https://github.com/pawanriko/ShortLink/stargazers"><img src="https://img.shields.io/github/stars/pawanriko/ShortLink?style=for-the-badge" alt="Stars"></a>
  <a href="https://github.com/pawanriko/ShortLink/forks"><img src="https://img.shields.io/github/forks/pawanriko/ShortLink?style=for-the-badge" alt="Forks"></a>
</p>

<p align="center">
  <a href="#quickstart">Quick start</a> · <a href="#apk">Android APK</a> · <a href="#notes--known-limits">Notes & limits</a> · MIT
</p>

<p align="center">
  <img src=".github/images/animated-header.svg" alt="ShortLink animated banner" width="100%" />
</p>

<p align="center">
  <img src=".github/images/typing.svg" alt="ShortLink rotating taglines" width="620" />
</p>

<img src="screenshots/live.jpg" alt="ShortLink web preview — short links that show you every click" width="100%" />

<table>
  <tr>
    <td width="33%" valign="top"><b>🔗 Short links</b><br/><sub>Paste a long link, pick a custom ending and expiry (7–90 days or never), get a short link instantly.</sub></td>
    <td width="33%" valign="top"><b>📍 Click analytics</b><br/><sub>Every click tracked by time, device, city, referrer and browser.</sub></td>
    <td width="33%" valign="top"><b>📊 Dashboard charts</b><br/><sub>30/90-day series and KPIs verified to sum exactly to each link's total clicks.</sub></td>
  </tr>
  <tr>
    <td valign="top"><b>📱 Android app</b><br/><sub>Expo / React Native app (SDK 58) with the same screens on web preview.</sub></td>
    <td valign="top"><b>📴 Offline mock mode</b><br/><sub>Works with no backend at all on seeded mock data — 8 links, 7,778 clicks.</sub></td>
    <td valign="top"><b>🔌 One-switch API</b><br/><sub>Flip <code>EXPO_PUBLIC_DATA_SOURCE=api</code> + <code>EXPO_PUBLIC_API_URL</code> and every screen talks to the Django API instead.</sub></td>
  </tr>
</table>

Shorten long links, track every click (time, device, city, referrer, browser),
and see it all on a clean dashboard. React Native (Expo) Android app +
Django + DRF backend. Built overnight, 8 Dec 2026.

- **Repo:** `pawanriko/ShortLink` (public)
- **Release:** `v1.1.0`
- **App:** `app/` — Expo SDK 58, TypeScript, expo-router
- **Backend:** `backend/` — Django 5.2 + DRF, PostgreSQL + Redis (SQLite + dummy cache for local dev)
- **Web preview:** `cd app && npm run export:web` (static export in `app/dist/`)

## How it fits together

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/images/architecture-dark.svg" />
    <img src=".github/images/architecture-light.svg" alt="ShortLink architecture: the Expo app and web preview talk to one core (short links, click tracking, dashboard charts); it runs on offline mock data by default and switches to the Django API, Postgres and Redis cache with one config change" width="880" />
  </picture>
</p>

## Quickstart
<p align="center">
  <img src=".github/images/workflow.svg" alt="ShortLink animated workflow diagram" width="100%" />
</p>

<p align="center">
  <img src=".github/images/demo.svg" alt="ShortLink animated product demo" width="720" />
</p>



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
python manage.py test        # 50 tests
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

<p align="center">
  <a href="#quickstart">Quick start</a> · <a href="#apk">Android APK</a> · <a href="LICENSE">MIT License</a>
</p>
