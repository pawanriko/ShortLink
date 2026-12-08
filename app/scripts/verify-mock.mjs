/**
 * Verifies the mock-data sum rules from src/data/mock.ts:
 *  - the 8 link totals sum to accountStats.totalClicks (7,778)
 *  - every link's 30-day series sums to exactly that link's total
 *  - every link's 90-day series (60 zero days + 30-day series) sums to its total
 *  - the 7-day KPI equals the sum of the last 7 days of the 30-day series
 *  - every breakdown group (devices, browsers, cities, referrers) sums to its link total
 *  - the account 30-day series sums to 7,778, is the day-by-day sum of
 *    the links' series, and its last 7 days equal the weekly bars and
 *    the 7-day KPI (no stale hand-typed total)
 *
 * Run: `npm run verify` (or `node scripts/verify-mock.mjs`).
 * Node 24 strips types from the imported .ts file directly.
 */
import {
  accountStats,
  getAccountSeries30,
  getLinkAnalytics,
  links,
  sum,
  weeklyClicks,
} from '../src/data/mock.ts';

let failures = 0;
function check(name, actual, expected) {
  const ok = actual === expected;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}: ${actual}${ok ? '' : ` (expected ${expected})`}`);
  if (!ok) failures += 1;
}

check('link totals sum to account total', sum(links.map((l) => l.clicks)), accountStats.totalClicks);
check('account 30-day series sums to account total', sum(getAccountSeries30()), accountStats.totalClicks);
check(
  'account 30-day series is the day-by-day sum of the links’ series',
  JSON.stringify(getAccountSeries30()),
  JSON.stringify(
    getAccountSeries30().map((_, day) =>
      sum(links.map((l) => getLinkAnalytics(l).series30[day])))),
);
check('account 7-day KPI = last 7 of account 30-day series', accountStats.clicksLast7Days, sum(getAccountSeries30().slice(-7)));
check('weekly bars sum to the 7-day KPI', sum(weeklyClicks.map((w) => w.clicks)), accountStats.clicksLast7Days);
check(
  'weekly bars are the last 7 days of the account series',
  JSON.stringify(weeklyClicks.map((w) => w.clicks)),
  JSON.stringify(getAccountSeries30().slice(-7)),
);
check(
  'topReferrerClicks = summed LinkedIn across links',
  accountStats.topReferrerClicks,
  sum(links.map((l) => getLinkAnalytics(l).referrers.find((r) => r.name === 'LinkedIn')?.value ?? 0)),
);

for (const link of links) {
  const a = getLinkAnalytics(link);
  check(`${link.shortCode}: 30-day series sums to total`, sum(a.series30), link.clicks);
  check(`${link.shortCode}: 30-day series has 30 points`, a.series30.length, 30);
  check(`${link.shortCode}: 90-day series sums to total`, sum(a.series90), link.clicks);
  check(`${link.shortCode}: 90-day series has 90 points`, a.series90.length, 90);
  check(`${link.shortCode}: 7-day KPI = last 7 of 30-day series`, a.clicks7, sum(a.series7));
  check(`${link.shortCode}: devices sum to total`, sum(a.devices.map((d) => d.value)), link.clicks);
  check(`${link.shortCode}: browsers sum to total`, sum(a.browsers.map((d) => d.value)), link.clicks);
  check(`${link.shortCode}: cities sum to total`, sum(a.cities.map((d) => d.value)), link.clicks);
  check(`${link.shortCode}: referrers sum to total`, sum(a.referrers.map((d) => d.value)), link.clicks);
  if (link.shortCode === 'resume') {
    check('resume: 30-day series sums to 2,137 (old bug was 2,638)', sum(a.series30), 2137);
    check('resume: top city is Delhi with 486', a.topCity.name === 'Delhi' ? a.topCity.value : -1, 486);
  }
}

if (failures > 0) {
  console.error(`\n${failures} check(s) failed.`);
  process.exit(1);
}
console.log('\nAll mock-data checks passed.');
