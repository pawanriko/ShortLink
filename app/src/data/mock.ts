/**
 * ShortLink mock data — the single source of truth for mock mode.
 *
 * ONLY src/api/client.ts imports this file. Every screen goes through the
 * client, so flipping DATA_SOURCE in src/config.ts swaps the whole app
 * to the Django API without touching any screen.
 *
 * SUM RULE (enforced by scripts/verify-mock.mjs and __tests__/mock.test.mjs):
 * - The 8 link totals sum to accountStats.totalClicks (7,778).
 * - Every link's 30-day daily series sums to exactly that link's total.
 * - Every link's 90-day series (60 zero days + the 30-day series) sums
 *   to exactly that link's total. All 8 links were created within the
 *   last 30 days, so every click really did happen inside the 90-day
 *   window — the leading zeros are honest, not a fudge.
 * - The 7-day KPI is the sum of the last 7 days of the 30-day series.
 * - Every breakdown group (devices, browsers, cities, referrers) sums
 *   to exactly that link's total.
 * - Account level is DERIVED from the links, never hand-typed: the
 *   account 30-day series is the day-by-day sum of the 8 links' series,
 *   the weekly bars are its last 7 days, clicksLast7Days is their sum,
 *   and topReferrerClicks is the summed LinkedIn count. (The old UI
 *   prompt hard-typed 1,724 for the weekly bars against a series whose
 *   last 7 days summed to 2,607 — that mismatch is fixed here.)
 * - uniqueVisitors (5,213) is the one hand-typed account number: it is
 *   deduplicated across links, so it is NOT the sum of the per-link
 *   unique visitors (5,455). The API returns the per-link sum instead;
 *   see the report for that known difference.
 *
 * The old UI build shipped a 30-day series for resume summing to 2,638
 * against a 2,137 total. That bug is fixed here: the series below is the
 * old shape scaled down and re-balanced so the last value absorbs the
 * rounding remainder, landing on exactly 2,137.
 */

export interface LinkItem {
  id: string;
  title: string;
  shortCode: string;
  destination: string;
  clicks: number;
  uniqueVisitors: number;
  createdAt: string; // ISO date
  expiresAt: string | null; // null means never
  tags: string[];
  status: 'active' | 'expired' | 'disabled';
  utm?: { source: string; medium: string; campaign: string };
}

export interface ClickRow {
  time: string;
  city: string;
  device: string;
  browser: string;
  referrer: string;
}

export interface BreakdownItem {
  name: string;
  value: number;
}

export const currentUser = {
  name: 'Pawan Kumar',
  handle: 'pawanriko',
  email: 'pawanriko@gmail.com',
  avatarInitial: 'P',
};

export const links: LinkItem[] = [
  { id: 'l1', title: 'Resume', shortCode: 'resume',
    destination: 'https://www.linkedin.com/in/pawanriko', clicks: 2137,
    uniqueVisitors: 1486, createdAt: '2026-11-14', expiresAt: '2026-12-14',
    tags: ['resume', 'jobs'], status: 'active' },
  { id: 'l2', title: 'Portfolio', shortCode: 'portfolio',
    destination: 'https://pawanriko.github.io/portfolio', clicks: 1863,
    uniqueVisitors: 1291, createdAt: '2026-11-18', expiresAt: null,
    tags: ['portfolio'], status: 'active' },
  { id: 'l3', title: 'Growly habit tracker', shortCode: 'growly',
    destination: 'https://growly-seven-pi.vercel.app', clicks: 941,
    uniqueVisitors: 673, createdAt: '2026-12-04', expiresAt: '2027-01-03',
    tags: ['project', 'saas'], status: 'active' },
  { id: 'l4', title: 'GitHub profile', shortCode: 'github',
    destination: 'https://github.com/pawanriko', clicks: 1204,
    uniqueVisitors: 864, createdAt: '2026-11-09', expiresAt: null,
    tags: ['code'], status: 'active' },
  { id: 'l5', title: 'Orchestrate hackathon', shortCode: 'orchestrate',
    destination: 'https://www.hackerrank.com/orchestrate', clicks: 317,
    uniqueVisitors: 241, createdAt: '2026-12-06', expiresAt: '2026-12-13',
    tags: ['hackathon'], status: 'active' },
  { id: 'l6', title: 'Resume PDF', shortCode: 'cv',
    destination: 'https://example.com/pawan-kumar-resume.pdf', clicks: 486,
    uniqueVisitors: 352, createdAt: '2026-11-21', expiresAt: '2026-12-21',
    tags: ['resume'], status: 'active' },
  { id: 'l7', title: 'Intro video', shortCode: 'intro',
    destination: 'https://www.youtube.com/watch?v=demo-placeholder', clicks: 672,
    uniqueVisitors: 431, createdAt: '2026-11-27', expiresAt: null,
    tags: ['video'], status: 'active' },
  { id: 'l8', title: 'DSA practice sheet', shortCode: 'dsa',
    destination: 'https://example.com/dsa-sheet', clicks: 158,
    uniqueVisitors: 117, createdAt: '2026-11-11', expiresAt: '2026-12-02',
    tags: ['study'], status: 'expired' },
];

/** Exact resume breakdowns from the UI spec — each group sums to 2,137. */
export const resumeDevices: BreakdownItem[] = [
  { name: 'Mobile', value: 1312 },
  { name: 'Desktop', value: 701 },
  { name: 'Tablet', value: 124 },
];
export const resumeBrowsers: BreakdownItem[] = [
  { name: 'Chrome', value: 1244 },
  { name: 'Safari', value: 464 },
  { name: 'Firefox', value: 201 },
  { name: 'Edge', value: 152 },
  { name: 'Other', value: 76 },
];
export const resumeCities: BreakdownItem[] = [
  { name: 'Delhi', value: 486 },
  { name: 'Mumbai', value: 351 },
  { name: 'Bengaluru', value: 264 },
  { name: 'Pune', value: 197 },
  { name: 'Jaipur', value: 138 },
  { name: 'Hyderabad', value: 121 },
  { name: 'Chennai', value: 104 },
  { name: 'Other', value: 476 },
];
export const resumeReferrers: BreakdownItem[] = [
  { name: 'LinkedIn', value: 812 },
  { name: 'Instagram', value: 463 },
  { name: 'Direct', value: 371 },
  { name: 'GitHub', value: 204 },
  { name: 'WhatsApp', value: 157 },
  { name: 'Google', value: 93 },
  { name: 'X', value: 37 },
];

export const resumeRecentClicks: ClickRow[] = [
  { time: '7 Dec, 14:32', city: 'Delhi', device: 'Android', browser: 'Chrome', referrer: 'Instagram' },
  { time: '7 Dec, 13:57', city: 'Mumbai', device: 'iOS', browser: 'Safari', referrer: 'LinkedIn' },
  { time: '7 Dec, 11:24', city: 'Bengaluru', device: 'Windows', browser: 'Chrome', referrer: 'Direct' },
  { time: '6 Dec, 19:41', city: 'Pune', device: 'Android', browser: 'Chrome', referrer: 'WhatsApp' },
  { time: '6 Dec, 17:08', city: 'Delhi', device: 'macOS', browser: 'Safari', referrer: 'GitHub' },
  { time: '6 Dec, 15:33', city: 'Jaipur', device: 'Android', browser: 'Firefox', referrer: 'Google' },
  { time: '6 Dec, 09:52', city: 'Hyderabad', device: 'iOS', browser: 'Chrome', referrer: 'Instagram' },
  { time: '5 Dec, 21:17', city: 'Chennai', device: 'Windows', browser: 'Edge', referrer: 'LinkedIn' },
];

// ---------------------------------------------------------------------------
// Deterministic series + breakdown scaling. Pure functions, no randomness,
// so the UI looks identical on every load and every sum is exact.
// ---------------------------------------------------------------------------

/** Shape of the old (buggy-sum) 30-day series, kept only as a shape. */
const BASE30 = [
  41, 38, 52, 47, 63, 58, 71, 66, 59, 74,
  69, 82, 77, 88, 81, 93, 87, 96, 91, 104,
  98, 112, 107, 119, 113, 126, 121, 134, 129, 142,
];
const BASE30_SUM = BASE30.reduce((a, b) => a + b, 0); // 2638

export function sum(values: number[]): number {
  return values.reduce((a, b) => a + b, 0);
}

/**
 * Scale BASE30 to sum to exactly `total` using largest-remainder rounding:
 * floor every value, then hand the leftover units to the entries with the
 * largest fractional parts. Deterministic, and the sum is exact by
 * construction. A zero-click link gets an all-zero series.
 */
export function scaleSeries(total: number): number[] {
  if (total <= 0) return BASE30.map(() => 0);
  const raw = BASE30.map((v) => (v * total) / BASE30_SUM);
  const floored = raw.map((v) => Math.floor(v));
  let remainder = total - sum(floored);
  const order = raw
    .map((v, i) => ({ i, frac: v - Math.floor(v) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  let k = 0;
  while (remainder > 0) {
    floored[order[k % order.length].i] += 1;
    remainder -= 1;
    k += 1;
  }
  return floored;
}

/** Scale a breakdown group (devices, browsers, cities, referrers) to a new total, exact sum. */
export function scaleBreakdown(items: BreakdownItem[], total: number): BreakdownItem[] {
  if (total <= 0) return items.map((it) => ({ name: it.name, value: 0 }));
  const srcSum = sum(items.map((it) => it.value));
  const raw = items.map((it) => ({ name: it.name, v: (it.value * total) / srcSum }));
  const floored = raw.map((r) => Math.floor(r.v));
  let remainder = total - sum(floored);
  const order = raw
    .map((r, i) => ({ i, frac: r.v - Math.floor(r.v) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  let k = 0;
  while (remainder > 0) {
    floored[order[k % order.length].i] += 1;
    remainder -= 1;
    k += 1;
  }
  return raw.map((r, i) => ({ name: r.name, value: floored[i] }));
}

export interface LinkAnalytics {
  link: LinkItem;
  series7: number[];
  series30: number[];
  series90: number[];
  clicks7: number;
  clicks30: number;
  clicks90: number;
  uniqueVisitors: number;
  devices: BreakdownItem[];
  browsers: BreakdownItem[];
  cities: BreakdownItem[];
  referrers: BreakdownItem[];
  topCity: BreakdownItem;
  recentClicks: ClickRow[];
}

export function getLinkAnalytics(link: LinkItem): LinkAnalytics {
  const series30 = scaleSeries(link.clicks);
  const series90 = [...Array<number>(60).fill(0), ...series30];
  const series7 = series30.slice(-7);
  const isResume = link.shortCode === 'resume';
  const devices = isResume ? resumeDevices : scaleBreakdown(resumeDevices, link.clicks);
  const browsers = isResume ? resumeBrowsers : scaleBreakdown(resumeBrowsers, link.clicks);
  const cities = isResume ? resumeCities : scaleBreakdown(resumeCities, link.clicks);
  const referrers = isResume ? resumeReferrers : scaleBreakdown(resumeReferrers, link.clicks);
  const topCity = [...cities].sort((a, b) => b.value - a.value)[0];
  return {
    link,
    series7,
    series30,
    series90,
    clicks7: sum(series7),
    clicks30: sum(series30),
    clicks90: sum(series90),
    uniqueVisitors: link.clicks <= 0 ? 0 : Math.round((1486 * link.clicks) / 2137),
    devices,
    browsers,
    cities,
    referrers,
    topCity,
    recentClicks: link.clicks <= 0 ? [] : resumeRecentClicks,
  };
}

/**
 * Account-level 30-day series for the dashboard line chart. Day-by-day
 * sum of the 8 links' series (not a separate scaling), so it always
 * agrees with the per-link charts. Sums to 7,778.
 */
export function getAccountSeries30(): number[] {
  const perLink = links.map((l) => getLinkAnalytics(l).series30);
  return perLink[0].map((_, day) => sum(perLink.map((s) => s[day])));
}

/**
 * Account stats, derived from the links (see the SUM RULE at the top).
 * uniqueVisitors stays hand-typed: it is deduplicated across links.
 */
export const accountStats = (() => {
  const analytics = links.map((l) => getLinkAnalytics(l));
  const referrerTotals = new Map<string, number>();
  for (const a of analytics) {
    for (const r of a.referrers) {
      referrerTotals.set(r.name, (referrerTotals.get(r.name) ?? 0) + r.value);
    }
  }
  const topReferrer = [...referrerTotals.entries()].sort((a, b) => b[1] - a[1])[0];
  return {
    totalClicks: sum(links.map((l) => l.clicks)),
    activeLinks: links.filter((l) => l.status === 'active').length,
    expiredLinks: links.filter((l) => l.status === 'expired').length,
    topReferrer: topReferrer[0],
    topReferrerClicks: topReferrer[1],
    clicksLast7Days: sum(getAccountSeries30().slice(-7)),
    uniqueVisitors: 5213,
  };
})();

/** Dashboard weekly bars: the last 7 days of the account 30-day series. */
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const weeklyClicks: { day: string; clicks: number }[] = (() => {
  const last7 = getAccountSeries30().slice(-7);
  const today = new Date();
  return last7.map((clicks, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() - (6 - i));
    return { day: WEEKDAYS[d.getDay()], clicks };
  });
})();
