# Changelog

## 1.1.0 — 9 December 2026

- Aligned login, registration, OTP, analytics, CSV and account APIs with Django.
- Added real profile/password updates, account deletion, logout token cleanup and browser CORS support.
- Fixed custom expiry dates, UTM fields and post-login link refresh.
- Made long modals scroll safely on short Android screens.
- Added empty-chart handling and accessible analytics links.
- Updated Expo SDK 58 dependencies and responsive bottom-tab icons.
- Verified desktop and 390px mobile web layouts, mock data, QR output and backend APIs.
- Added real password reset (email link + confirm endpoints), `GET /api/auth/me` session restore and an auth guard so signed-out visitors are sent to login instead of empty screens.
- Fixed a lockout bug: a stale/revoked token no longer blocks login/register/reset (public auth endpoints never carry the stored token, 401s clear it, and the backend treats an invalid token as anonymous).
- Short links now redirect-and-count in a single hop (no append-slash 301 losing the referrer).
- Landing-page shorten while signed out routes to signup and restores the draft URL on the dashboard after registering.
- Removed demo-only preferences and hardcoded stats copy; dashboard/landing numbers now come from the API.
- Premium glass UI: aurora background, frosted cards/menus, gradient CTAs, animated modals/toasts, cursor follower on web (native cursor untouched), and a floating mobile tab bar.

## 1.0.0 — 8 December 2026

- Initial ShortLink Expo app and Django backend.
