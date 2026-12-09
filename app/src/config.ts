/**
 * Single switch that decides where the app gets its data.
 *
 * - 'mock': everything runs on the typed mock data in src/data/mock.ts.
 *   No network is used. This is the default while the Django backend
 *   is being built in the sibling `backend` folder.
 * - 'api': talk to the Django REST API at API_URL with a token stored
 *   in SecureStore (native) / AsyncStorage (web). Flip this one line
 *   and set API_URL — no other file needs to change, because every
 *   screen goes through src/api/client.ts and no other file imports
 *   mock data directly.
 *
 * Both values can also be supplied at build/run time without editing
 * this file (handy for the web preview and CI):
 *   EXPO_PUBLIC_DATA_SOURCE=api EXPO_PUBLIC_API_URL=http://127.0.0.1:8000 npm run web
 */
const envSource = (process.env.EXPO_PUBLIC_DATA_SOURCE ?? '').toLowerCase();
const envApiUrl = (process.env.EXPO_PUBLIC_API_URL ?? '').trim();

export const DATA_SOURCE: 'mock' | 'api' =
  envSource === 'api' || envSource === 'mock' ? envSource : 'mock';

/** Base URL of the Django REST API, e.g. 'https://api.short.link'. Empty in mock mode. */
export const API_URL: string = envApiUrl;

/** Test OTP accepted in mock mode. Shown in a clearly labelled banner on the OTP screen. */
export const TEST_OTP = '123456';

/** App version shown in Settings. Keep in sync with package.json + app.json. */
export const APP_VERSION = '1.1.0';
