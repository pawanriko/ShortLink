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
 */
export const DATA_SOURCE: 'mock' | 'api' = 'mock';

/** Base URL of the Django REST API, e.g. 'https://api.short.link'. Empty in mock mode. */
export const API_URL: string = '';

/** Test OTP accepted in mock mode. Shown in a clearly labelled banner on the OTP screen. */
export const TEST_OTP = '123456';

/** App version shown in Settings. */
export const APP_VERSION = '1.0.0';
