/**
 * Dashboard: create card, 3 stat cards, weekly bar chart with 7d/30d
 * toggle, recent links. Skeletons for 600ms on first open.
 */
import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { api } from '../../src/api/client';
import { BarChart, LineChart } from '../../src/components/charts';
import { ShortenerWidget } from '../../src/components/ShortenerWidget';
import { useApp, useTheme } from '../../src/store';
import { formatNumber } from '../../src/lib/format';
import { Card, ChipRow, CopyBtn, EmptyState, Reveal, ScreenScroll, Skeleton, T } from '../../src/components/ui';

export default function Dashboard() {
  const { colors } = useTheme();
  const { links, linksLoading } = useApp();
  const params = useLocalSearchParams<{ draft?: string }>();
  const draft = typeof params.draft === 'string' ? params.draft : '';
  const [stats, setStats] = useState<{ totalClicks: number; activeLinks: number; topReferrer: string; topReferrerClicks: number; expiredLinks: number } | null>(null);
  const [weekly, setWeekly] = useState<{ day: string; clicks: number }[]>([]);
  const [series30, setSeries30] = useState<number[]>([]);
  const [range, setRange] = useState('7 days');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setLoading(false), 600);
    return () => clearTimeout(t);
  }, []);

  // Refetch stats whenever the link list changes (e.g. a link was just
  // created in the widget above) so the KPI cards never go stale.
  const linksCount = links.length;
  useEffect(() => {
    api.getAccountStats().then(setStats).catch(() => undefined);
    api.getWeeklyClicks().then(setWeekly).catch(() => undefined);
    api.getAccountSeries30().then(setSeries30).catch(() => undefined);
  }, [linksCount]);

  const showSkeleton = loading || linksLoading;
  const recent = [...links].sort((a, b) => b.clicks - a.clicks).slice(0, 5);
  const maxWeekly = weekly.reduce((m, d) => Math.max(m, d.clicks), 0);
  const highlightIndex = weekly.findIndex((d) => d.clicks === maxWeekly);

  return (
    <ScreenScroll>
      <T size={24} weight="semibold">
        Dashboard
      </T>

      <Reveal>
        <Card>
          <T size={20} weight="semibold">
            Create short link
          </T>
          <T size={14} color={colors.secondary} style={{ marginTop: 2, marginBottom: 12 }}>
            Paste a long URL, add an alias or expiry, share anywhere.
          </T>
          <ShortenerWidget compact initialUrl={draft} />
        </Card>
      </Reveal>

      {showSkeleton ? (
        <View style={{ flexDirection: 'row', gap: 16, flexWrap: 'wrap' }}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={96} style={{ flex: 1, minWidth: 160 }} />
          ))}
        </View>
      ) : (
        <View style={{ flexDirection: 'row', gap: 16, flexWrap: 'wrap' }}>
          {[
            { label: 'Total clicks', value: stats ? formatNumber(stats.totalClicks) : '—', sub: `Across ${links.length} link${links.length === 1 ? '' : 's'}` },
            { label: 'Active links', value: stats ? String(stats.activeLinks) : '—', sub: `${stats?.expiredLinks ?? links.filter((l) => l.status === 'expired').length} expired` },
            { label: 'Top referrer', value: stats?.topReferrer ?? '—', sub: stats?.topReferrer ? `${formatNumber(stats.topReferrerClicks)} clicks from ${stats.topReferrer}` : 'No clicks yet' },
          ].map((s) => (
            <Pressable key={s.label} onPress={() => router.push('/(tabs)/links')} style={{ flex: 1, minWidth: 160 }}>
              <Card>
                <T size={12} weight="semibold" color={colors.secondary}>
                  {s.label.toUpperCase()}
                </T>
                <T size={24} mono weight="bold" style={{ marginTop: 4 }}>
                  {s.value}
                </T>
                <T size={12} color={colors.secondary} style={{ marginTop: 2 }}>
                  {s.sub}
                </T>
              </Card>
            </Pressable>
          ))}
        </View>
      )}

      <Reveal>
        <Card>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
            <T size={20} weight="semibold">
              Clicks this week
            </T>
            <ChipRow options={['7 days', '30 days']} value={range} onChange={setRange} ariaLabel="Chart range" />
          </View>
          {showSkeleton ? (
            <Skeleton height={180} />
          ) : range === '7 days' ? (
            <BarChart data={weekly.map((w) => ({ label: w.day, value: w.clicks }))} highlightIndex={highlightIndex} />
          ) : (
            <LineChart data={series30} />
          )}
          <T size={12} color={colors.secondary} style={{ marginTop: 8 }}>
            {range === '7 days' ? 'Bars show clicks per day, Monday to Sunday.' : 'Line shows daily clicks for the last 30 days.'}
          </T>
        </Card>
      </Reveal>

      <Reveal>
        <Card>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <T size={20} weight="semibold">
              Recent links
            </T>
            <Pressable onPress={() => router.push('/(tabs)/links')}>
              <T size={14} weight="medium" color={colors.primary}>
                View all links
              </T>
            </Pressable>
          </View>
          {showSkeleton ? (
            <View style={{ gap: 8 }}>
              {[0, 1, 2, 3, 4].map((i) => (
                <Skeleton key={i} height={48} />
              ))}
            </View>
          ) : links.length === 0 ? (
            <EmptyState title="No links yet. Create your first short link above." />
          ) : (
            <View>
              {recent.map((l, i) => (
                <Pressable
                  key={l.id}
                  onPress={() => router.push(`/links/${l.shortCode}` as never)}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                    paddingVertical: 10,
                    borderBottomWidth: i === recent.length - 1 ? 0 : 1,
                    borderBottomColor: colors.cardBorder,
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <T size={16} mono weight="bold">
                      {`short.link/${l.shortCode}`}
                    </T>
                    <T size={12} color={colors.secondary} numberOfLines={1}>
                      {l.destination}
                    </T>
                  </View>
                  <T size={14} mono>
                    {`${formatNumber(l.clicks)} clicks`}
                  </T>
                  <CopyBtn text={`short.link/${l.shortCode}`} small />
                </Pressable>
              ))}
            </View>
          )}
        </Card>
      </Reveal>
    </ScreenScroll>
  );
}
