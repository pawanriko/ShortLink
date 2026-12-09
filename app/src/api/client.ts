/**
 * The only data layer in the app. Every screen calls these functions;
 * no screen imports src/data/mock.ts directly.
 *
 * Two implementations live behind one interface, selected by DATA_SOURCE
 * in src/config.ts:
 * - mock: typed mock data, fully offline. OTP test code is 123456.
 * - api: Django REST API at API_URL, token auth via SecureStore.
 */
import { DATA_SOURCE, API_URL, TEST_OTP } from '../config';
import * as mock from '../data/mock';
import type { ClickRow, LinkAnalytics, LinkItem } from '../data/mock';
import { buildClicksCsv, buildLinksCsv } from '../lib/csv';
import { generateShortCode } from '../lib/shortcode';

export interface CreateLinkInput {
  destination: string;
  title?: string;
  shortCode?: string;
  expiresInDays?: number | null;
  /** Explicit ISO date (YYYY-MM-DD). Wins over expiresInDays when present. */
  expiresAt?: string | null;
  tags?: string[];
  utm?: { source: string; medium: string; campaign: string };
}

export interface UpdateLinkInput {
  destination?: string;
  title?: string;
  expiresAt?: string | null;
  tags?: string[];
  status?: LinkItem['status'];
}

export interface AuthUser {
  name: string;
  handle: string;
  email: string;
  avatarInitial: string;
}

export type RangeKey = 7 | 30 | 90;

export interface ResetRequestResult {
  detail: string;
  /** Present in development only so the flow is testable without SMTP. */
  devUid?: string;
  devToken?: string;
  devResetUrl?: string;
  testMode?: boolean;
}

export interface ApiClient {
  getLinks(): Promise<LinkItem[]>;
  getLink(code: string): Promise<LinkItem | null>;
  createLink(input: CreateLinkInput): Promise<LinkItem>;
  updateLink(code: string, input: UpdateLinkInput): Promise<LinkItem>;
  deleteLink(code: string): Promise<void>;
  getAnalytics(code: string): Promise<LinkAnalytics | null>;
  getAccountStats(): Promise<typeof mock.accountStats>;
  getAccountSeries30(): Promise<number[]>;
  getWeeklyClicks(): Promise<{ day: string; clicks: number }[]>;
  checkAlias(alias: string): Promise<boolean>;
  login(email: string, password: string): Promise<AuthUser>;
  register(name: string, email: string, password: string): Promise<AuthUser>;
  logout(): Promise<void>;
  getCurrentUser(): Promise<AuthUser>;
  updateProfile(name: string, email: string, handle: string): Promise<AuthUser>;
  changePassword(currentPassword: string, newPassword: string): Promise<void>;
  requestPasswordReset(email: string): Promise<ResetRequestResult>;
  confirmPasswordReset(uid: string, token: string, newPassword: string): Promise<void>;
  requestOtp(phone: string): Promise<{ testCode?: string }>;
  verifyOtp(phone: string, code: string): Promise<AuthUser>;
  exportLinkCsv(code: string): Promise<{ filename: string; csv: string }>;
  exportAllLinksCsv(): Promise<{ filename: string; csv: string }>;
  deleteAccount(): Promise<void>;
}

// ---------------------------------------------------------------------------
// Mock implementation (in-memory copy of mock.ts so edits/deletes persist
// for the session without mutating the source literals).
// ---------------------------------------------------------------------------

let mockLinks: LinkItem[] = mock.links.map((l) => ({ ...l, tags: [...l.tags] }));
let mockUser: AuthUser = { ...mock.currentUser };

function expiryFromDays(days: number | null | undefined): string | null {
  if (days === null || days === undefined) return null;
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

const mockClient: ApiClient = {
  async getLinks() {
    return mockLinks.map((l) => ({ ...l }));
  },
  async getLink(code) {
    const found = mockLinks.find((l) => l.shortCode === code);
    return found ? { ...found } : null;
  },
  async createLink(input) {
    const code = (input.shortCode || generateShortCode(input.destination)).toLowerCase();
    if (mockLinks.some((l) => l.shortCode === code)) {
      throw new Error('This ending is already taken. Try another one.');
    }
    const link: LinkItem = {
      id: `l${Date.now()}`,
      title: input.title?.trim() || 'Untitled link',
      shortCode: code,
      destination: input.destination.trim(),
      clicks: 0,
      uniqueVisitors: 0,
      createdAt: new Date().toISOString().slice(0, 10),
      expiresAt:
        input.expiresAt !== undefined
          ? input.expiresAt
          : expiryFromDays(input.expiresInDays ?? 30),
      tags: input.tags ?? [],
      status: 'active',
      utm: input.utm,
    };
    mockLinks = [link, ...mockLinks];
    return { ...link };
  },
  async updateLink(code, input) {
    const idx = mockLinks.findIndex((l) => l.shortCode === code);
    if (idx < 0) throw new Error('Link not found.');
    mockLinks[idx] = { ...mockLinks[idx], ...input, tags: input.tags ?? mockLinks[idx].tags };
    return { ...mockLinks[idx] };
  },
  async deleteLink(code) {
    mockLinks = mockLinks.filter((l) => l.shortCode !== code);
  },
  async getAnalytics(code) {
    const link = mockLinks.find((l) => l.shortCode === code);
    if (!link) return null;
    return mock.getLinkAnalytics(link);
  },
  async getAccountStats() {
    return { ...mock.accountStats };
  },
  async getAccountSeries30() {
    return mock.getAccountSeries30();
  },
  async getWeeklyClicks() {
    return mock.weeklyClicks;
  },
  async checkAlias(alias) {
    return !mockLinks.some((l) => l.shortCode === alias.toLowerCase());
  },
  async login(email) {
    mockUser = { ...mock.currentUser, email };
    return { ...mockUser };
  },
  async register(name, email) {
    const handle = name.toLowerCase().replace(/[^a-z0-9]+/g, '');
    mockUser = { name, handle: handle || 'user', email, avatarInitial: (name[0] || 'S').toUpperCase() };
    return { ...mockUser };
  },
  async getCurrentUser() {
    return { ...mockUser };
  },
  async updateProfile(name, email, handle) {
    mockUser = {
      ...mockUser,
      name,
      email,
      handle,
      avatarInitial: (name[0] || 'S').toUpperCase(),
    };
    return { ...mockUser };
  },
  async changePassword() {
    // Mock mode validates fields in the screen and keeps no real password.
  },
  async requestPasswordReset(email) {
    // Offline demo: no email leaves the device. The screen says so.
    return {
      detail: 'Demo mode: no email is sent. Set a new password below.',
      devUid: 'demo',
      devToken: 'demo',
      testMode: true,
    };
  },
  async confirmPasswordReset() {
    // Offline demo has no stored password; the screen explains this.
  },
  async requestOtp() {
    // Mock mode sends no SMS; the screen shows the fixed test code.
    return { testCode: TEST_OTP };
  },
  async verifyOtp(phone, code) {
    if (code !== TEST_OTP) throw new Error('That code does not match. Check the 6 digits and try again.');
    mockUser = { ...mock.currentUser };
    return { ...mockUser, handle: `user${phone.replace(/\D/g, '').slice(-4)}` };
  },
  async deleteAccount() {
    mockLinks = [];
    mockUser = { ...mock.currentUser };
  },
  async logout() {
    mockUser = { ...mock.currentUser };
  },
  async exportLinkCsv(code) {
    const link = mockLinks.find((l) => l.shortCode === code);
    const rows: ClickRow[] = link && link.clicks > 0 ? mock.resumeRecentClicks : [];
    return { filename: `shortlink-${code}-analytics.csv`, csv: buildClicksCsv(rows, code) };
  },
  async exportAllLinksCsv() {
    return {
      filename: 'shortlink-links.csv',
      csv: buildLinksCsv(mockLinks.map((l) => ({ ...l }))),
    };
  },
};

// ---------------------------------------------------------------------------
// Django REST API implementation. Only used when DATA_SOURCE === 'api'.
// Endpoints (see backend/links/urls.py — no trailing slash):
//   POST /api/auth/login  POST /api/auth/register  DELETE /api/auth/account
//   POST /api/auth/phone/request-otp  POST /api/auth/phone/verify-otp
//   GET  /api/links/  POST /api/links/  GET/PATCH/DELETE /api/links/:code/
//   GET  /api/links/:code/analytics/  GET /api/links/check-alias/?alias=x
//   GET  /api/links/:code/export.csv  GET /api/links/export.csv
//   GET  /api/analytics/account/  /api/analytics/account-series/  /api/analytics/weekly/
// ---------------------------------------------------------------------------

async function getToken(): Promise<string | null> {
  try {
    const SecureStore = await import('expo-secure-store');
    return await SecureStore.getItemAsync('shortlink.token');
  } catch {
    const AsyncStorage = (await import('@react-native-async-storage/async-storage')).default;
    return AsyncStorage.getItem('shortlink.token');
  }
}

async function saveToken(token: string): Promise<void> {
  try {
    const SecureStore = await import('expo-secure-store');
    await SecureStore.setItemAsync('shortlink.token', token);
  } catch {
    const AsyncStorage = (await import('@react-native-async-storage/async-storage')).default;
    await AsyncStorage.setItem('shortlink.token', token);
  }
}

async function clearToken(): Promise<void> {
  try {
    const SecureStore = await import('expo-secure-store');
    await SecureStore.deleteItemAsync('shortlink.token');
  } catch {
    const AsyncStorage = (await import('@react-native-async-storage/async-storage')).default;
    await AsyncStorage.removeItem('shortlink.token');
  }
}

/** Auth endpoints that must never carry a stored token: a stale/revoked
 * token would make DRF reject the request with "Invalid token." before the
 * login/register view even runs, locking the user out forever after e.g. a
 * password reset revoked every token. */
const PUBLIC_AUTH_PATHS = [
  '/api/auth/login',
  '/api/auth/register',
  '/api/auth/phone/',
  '/api/auth/password/reset-request',
  '/api/auth/password/reset-confirm',
];

async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  if (!API_URL) throw new Error('API_URL is not set in src/config.ts.');
  const isPublic = PUBLIC_AUTH_PATHS.some((p) => path.startsWith(p));
  const token = isPublic ? null : await getToken();
  const res = await fetch(`${API_URL.replace(/\/$/, '')}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Token ${token}` } : {}),
      ...(init.headers || {}),
    },
  });
  if (res.status === 401) {
    // Stored token is dead (revoked/expired): drop it so it cannot poison
    // the next login attempt.
    await clearToken();
  }
  if (!res.ok) {
    let message = `Request failed (${res.status}).`;
    try {
      const body = (await res.json()) as Record<string, unknown>;
      const fieldError = Object.values(body).find(
        (value) => typeof value === 'string' || (Array.isArray(value) && value.length > 0),
      );
      message =
        (typeof body.detail === 'string' && body.detail) ||
        (typeof body.message === 'string' && body.message) ||
        (typeof fieldError === 'string' ? fieldError : Array.isArray(fieldError) ? String(fieldError[0]) : '') ||
        message;
    } catch {
      /* keep default */
    }
    throw new Error(message);
  }
  return res;
}

function mapLink(raw: Record<string, unknown>): LinkItem {
  return {
    id: String(raw.id ?? raw.short_code),
    title: String(raw.title ?? 'Untitled link'),
    shortCode: String(raw.short_code ?? raw.shortCode),
    destination: String(raw.destination ?? raw.long_url ?? ''),
    clicks: Number(raw.clicks ?? 0),
    uniqueVisitors: Number(raw.unique_visitors ?? raw.uniqueVisitors ?? 0),
    createdAt: String(raw.created_at ?? raw.createdAt ?? '').slice(0, 10),
    expiresAt: raw.expires_at ? String(raw.expires_at).slice(0, 10) : null,
    tags: Array.isArray(raw.tags) ? (raw.tags as string[]) : [],
    status: (raw.status as LinkItem['status']) ?? 'active',
  };
}

function apiExpiry(value: string | null | undefined): string | null | undefined {
  if (!value || value.includes('T')) return value;
  return `${value}T23:59:59`;
}

const apiClient: ApiClient = {
  async getLinks() {
    const res = await apiFetch('/api/links/');
    const data = await res.json();
    const list = Array.isArray(data) ? data : data.results ?? [];
    return list.map(mapLink);
  },
  async getLink(code) {
    const res = await apiFetch(`/api/links/${encodeURIComponent(code)}/`);
    return mapLink(await res.json());
  },
  async createLink(input) {
    const res = await apiFetch('/api/links/', {
      method: 'POST',
      body: JSON.stringify({
        destination: input.destination,
        title: input.title,
        short_code: input.shortCode,
        // The backend accepts either an absolute date or a day count.
        expires_at: apiExpiry(input.expiresAt),
        expires_in_days: input.expiresInDays,
        tags: input.tags,
        utm_source: input.utm?.source,
        utm_medium: input.utm?.medium,
        utm_campaign: input.utm?.campaign,
      }),
    });
    return mapLink(await res.json());
  },
  async updateLink(code, input) {
    const res = await apiFetch(`/api/links/${encodeURIComponent(code)}/`, {
      method: 'PATCH',
      body: JSON.stringify({
        destination: input.destination,
        title: input.title,
        expires_at: apiExpiry(input.expiresAt),
        tags: input.tags,
        status: input.status,
      }),
    });
    return mapLink(await res.json());
  },
  async deleteLink(code) {
    await apiFetch(`/api/links/${encodeURIComponent(code)}/`, { method: 'DELETE' });
  },
  async getAnalytics(code) {
    const res = await apiFetch(`/api/links/${encodeURIComponent(code)}/analytics/`);
    const raw = await res.json();
    const link = await this.getLink(code);
    if (!link) return null;
    // Server returns series + breakdowns; map them onto the app shape.
    const a = mock.getLinkAnalytics(link);
    return {
      ...a,
      series30: raw.daily_30 ?? a.series30,
      series7: (raw.daily_30 ?? a.series30).slice(-7),
      series90: raw.daily_90 ?? a.series90,
      clicks7: raw.clicks_7 ?? a.clicks7,
      clicks30: raw.clicks_30 ?? a.clicks30,
      clicks90: raw.clicks_90 ?? a.clicks90,
      devices: raw.devices ?? a.devices,
      browsers: raw.browsers ?? a.browsers,
      cities: raw.cities ?? a.cities,
      referrers: raw.referrers ?? a.referrers,
      recentClicks: raw.recent_clicks ?? a.recentClicks,
    };
  },
  async getAccountSeries30() {
    const res = await apiFetch('/api/analytics/account-series/?days=30');
    const raw = await res.json();
    return raw.series ?? mock.getAccountSeries30();
  },
  async getAccountStats() {
    const empty = {
      totalClicks: 0,
      activeLinks: 0,
      expiredLinks: 0,
      topReferrer: '',
      topReferrerClicks: 0,
      clicksLast7Days: 0,
      uniqueVisitors: 0,
    };
    try {
      const res = await apiFetch('/api/analytics/account/');
      return (await res.json()) as typeof mock.accountStats;
    } catch {
      return empty;
    }
  },
  async getWeeklyClicks() {
    const res = await apiFetch('/api/analytics/weekly/');
    const raw = await res.json();
    return raw.weekly ?? [];
  },
  async checkAlias(alias) {
    const res = await apiFetch(`/api/links/check-alias/?alias=${encodeURIComponent(alias)}`);
    const raw = await res.json();
    return raw.available === true;
  },
  async login(email, password) {
    const res = await apiFetch('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
    const raw = await res.json();
    if (raw.token) await saveToken(raw.token);
    return {
      name: raw.user?.name ?? mock.currentUser.name,
      handle: raw.user?.handle ?? (email.split('@')[0] || mock.currentUser.handle),
      email: raw.user?.email ?? email,
      avatarInitial: (raw.user?.name ?? 'S')[0].toUpperCase(),
    };
  },
  async register(name, email, password) {
    const res = await apiFetch('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    });
    const raw = await res.json();
    if (raw.token) await saveToken(raw.token);
    return {
      name: raw.user?.name ?? name,
      handle: raw.user?.handle ?? name.toLowerCase().replace(/[^a-z0-9]+/g, ''),
      email: raw.user?.email ?? email,
      avatarInitial: (name[0] || 'S').toUpperCase(),
    };
  },
  async getCurrentUser() {
    const res = await apiFetch('/api/auth/me');
    const raw = await res.json();
    return {
      name: raw.user?.name ?? '',
      handle: raw.user?.handle ?? '',
      email: raw.user?.email ?? '',
      avatarInitial: (raw.user?.name ?? 'S')[0].toUpperCase(),
    };
  },
  async updateProfile(name, email, handle) {
    const res = await apiFetch('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify({ name, email, handle }),
    });
    const raw = await res.json();
    return {
      name: raw.user?.name ?? name,
      handle: raw.user?.handle ?? handle,
      email: raw.user?.email ?? email,
      avatarInitial: (raw.user?.name ?? name)[0].toUpperCase(),
    };
  },
  async changePassword(currentPassword, newPassword) {
    await apiFetch('/api/auth/password', {
      method: 'POST',
      body: JSON.stringify({
        current_password: currentPassword,
        new_password: newPassword,
      }),
    });
  },
  async requestPasswordReset(email) {
    const res = await apiFetch('/api/auth/password/reset-request', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
    const raw = (await res.json()) as Record<string, unknown>;
    return {
      detail: String(raw.detail ?? 'If an account exists, a reset link has been sent.'),
      devUid: typeof raw.dev_uid === 'string' ? raw.dev_uid : undefined,
      devToken: typeof raw.dev_token === 'string' ? raw.dev_token : undefined,
      devResetUrl: typeof raw.dev_reset_url === 'string' ? raw.dev_reset_url : undefined,
      testMode: raw.test_mode === true,
    };
  },
  async confirmPasswordReset(uid, token, newPassword) {
    await apiFetch('/api/auth/password/reset-confirm', {
      method: 'POST',
      body: JSON.stringify({ uid, token, new_password: newPassword }),
    });
  },
  async requestOtp(phone) {
    // FIREBASE SWITCH (Phase 2): replace this fetch with Firebase Phone Auth
    // (signInWithPhoneNumber + RecaptchaVerifier on web, or the native
    // Firebase Auth phone flow). Do NOT paste Firebase keys into this file;
    // they belong in the Firebase console + app config.
    const res = await apiFetch('/api/auth/phone/request-otp', {
      method: 'POST',
      body: JSON.stringify({ phone }),
    });
    const raw = (await res.json()) as Record<string, unknown>;
    // Only present when the backend runs with TEST_OTP_MODE=True.
    return { testCode: typeof raw.test_code === 'string' ? raw.test_code : undefined };
  },
  async verifyOtp(phone, code) {
    const res = await apiFetch('/api/auth/phone/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ phone, code }),
    });
    const raw = await res.json();
    if (raw.token) await saveToken(raw.token);
    return {
      name: raw.user?.name ?? mock.currentUser.name,
      handle: raw.user?.handle ?? mock.currentUser.handle,
      email: raw.user?.email ?? mock.currentUser.email,
      avatarInitial: (raw.user?.name ?? 'S')[0].toUpperCase(),
    };
  },
  async deleteAccount() {
    await apiFetch('/api/auth/account', { method: 'DELETE' });
    await clearToken();
  },
  async logout() {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      /* The token may already be invalid; clearing it locally is what matters. */
    }
    await clearToken();
  },
  async exportLinkCsv(code) {
    const res = await apiFetch(`/api/links/${encodeURIComponent(code)}/export.csv`);
    return { filename: `shortlink-${code}-analytics.csv`, csv: await res.text() };
  },
  async exportAllLinksCsv() {
    // Build the CSV from the same list the UI shows, so the download works
    // without a separate endpoint and always matches the current filters.
    const links = await this.getLinks();
    return { filename: 'shortlink-links.csv', csv: buildLinksCsv(links) };
  },
};

export const api: ApiClient = DATA_SOURCE === 'api' ? apiClient : mockClient;

/** Test-only helper: restore the mock link list to the spec literals. */
export function resetMockData(): void {
  mockLinks = mock.links.map((l) => ({ ...l, tags: [...l.tags] }));
}
