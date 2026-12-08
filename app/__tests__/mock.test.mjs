/**
 * Regression tests for the mock-data sum rules (deep-check items 1 & 2).
 *
 * - 90-day chart series must have exactly 90 points (the old UI build
 *   shipped only 74) and sum to the link total.
 * - 30-day series must sum to exactly the link total (the old UI build
 *   shipped a resume series summing to 2,638 against a 2,137 total).
 * - The 90-day series is 60 honest zero days + the 30-day series: every
 *   link was created inside the last 30 days, so no clicks fall outside
 *   the 90-day window.
 *
 * Plain node:test (no Jest): run with `npm test`.
 * Imports the TS source directly via node's type stripping, the same
 * pattern as scripts/verify-mock.mjs.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  accountStats,
  getAccountSeries30,
  getLinkAnalytics,
  links,
  scaleSeries,
  sum,
  weeklyClicks,
} from '../src/data/mock.ts';

describe('mock series lengths and sums', () => {
  for (const link of links) {
    const a = getLinkAnalytics(link);
    it(`${link.shortCode}: 30-day series has 30 points and sums to ${link.clicks}`, () => {
      assert.equal(a.series30.length, 30);
      assert.equal(sum(a.series30), link.clicks);
      assert.equal(a.clicks30, link.clicks);
    });
    it(`${link.shortCode}: 90-day series has 90 points and sums to ${link.clicks}`, () => {
      assert.equal(a.series90.length, 90);
      assert.equal(sum(a.series90), link.clicks);
      assert.equal(a.clicks90, link.clicks);
    });
    it(`${link.shortCode}: 90-day series is 60 zero days + the 30-day series`, () => {
      assert.deepEqual(a.series90.slice(0, 60), Array(60).fill(0));
      assert.deepEqual(a.series90.slice(60), a.series30);
    });
    it(`${link.shortCode}: 7-day KPI is the last 7 days of the 30-day series`, () => {
      assert.equal(a.series7.length, 7);
      assert.deepEqual(a.series7, a.series30.slice(-7));
      assert.equal(a.clicks7, sum(a.series7));
    });
    it(`${link.shortCode}: every breakdown group sums to the link total`, () => {
      for (const group of [a.devices, a.browsers, a.cities, a.referrers]) {
        assert.equal(sum(group.map((g) => g.value)), link.clicks);
      }
      assert.equal(a.topCity.value, Math.max(...a.cities.map((c) => c.value)));
    });
  }

  it('link totals sum to the account total (7,778)', () => {
    assert.equal(sum(links.map((l) => l.clicks)), accountStats.totalClicks);
    assert.equal(accountStats.totalClicks, 7778);
  });

  it('account 30-day series has 30 points, sums to 7,778, and is the day-by-day sum of the links’ series', () => {
    const s = getAccountSeries30();
    assert.equal(s.length, 30);
    assert.equal(sum(s), 7778);
    const perLink = links.map((l) => getLinkAnalytics(l).series30);
    assert.deepEqual(s, perLink[0].map((_, day) => sum(perLink.map((x) => x[day]))));
  });

  it('weekly bars are the last 7 days of the account series and sum to the 7-day KPI', () => {
    const s = getAccountSeries30();
    assert.deepEqual(weeklyClicks.map((w) => w.clicks), s.slice(-7));
    assert.equal(sum(weeklyClicks.map((w) => w.clicks)), accountStats.clicksLast7Days);
    assert.equal(accountStats.clicksLast7Days, sum(s.slice(-7)));
  });

  it('topReferrerClicks is the summed LinkedIn count across links', () => {
    const total = sum(
      links.map(
        (l) => getLinkAnalytics(l).referrers.find((r) => r.name === 'LinkedIn')?.value ?? 0,
      ),
    );
    assert.equal(accountStats.topReferrer, 'LinkedIn');
    assert.equal(accountStats.topReferrerClicks, total);
  });

  it('scaleSeries(2137) sums to exactly 2137 (old bug: 2638)', () => {
    assert.equal(sum(scaleSeries(2137)), 2137);
  });

  it('scaleSeries(0) is all zeros and scaleSeries(1) sums to 1', () => {
    assert.deepEqual(scaleSeries(0), Array(30).fill(0));
    assert.equal(sum(scaleSeries(1)), 1);
  });
});
