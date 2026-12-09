/**
 * Per-link analytics: header, range selector (7/30/90), 4 KPI cards,
 * clicks-over-time chart, devices donut, browsers bars, top cities and
 * referrers, recent clicks table, CSV download.
 */
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Link, router, useLocalSearchParams } from 'expo-router';
import { api, type RangeKey } from '../../src/api/client';
import type { LinkAnalytics } from '../../src/data/mock';
import { BarsList, Donut, LineChart, TopList } from '../../src/components/charts';
import { CreateLinkModal, QrPanel } from '../../src/components/LinkModals';
import { downloadTextFile } from '../../src/lib/download';
import { buildClicksCsv } from '../../src/lib/csv';
import { expiryLabel, formatDate, formatNumber, shortUrl } from '../../src/lib/format';
import { useApp, useTheme } from '../../src/store';
import { Badge, Btn, Card, ChipRow, CopyBtn, EmptyState, Reveal, ScreenScroll, Skeleton, T } from '../../src/components/ui';

export default function LinkAnalyticsPage() {
  const { colors } = useTheme();
  const { pushToast } = useApp();
  const { code } = useLocalSearchParams<{ code: string }>();
  const [data, setData] = useState<LinkAnalytics | null>(null);
  const [missing, setMissing] = useState(false);
  const [range, setRange] = useState<RangeKey>(30);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    let alive = true;
    const t = setTimeout(() => {
      setLoading(true);
      api.getAnalytics(code ?? '').then((a) => {
        if (!alive) return;
        if (!a) setMissing(true);
        else setData(a);
        setLoading(false);
      }).catch(() => {
        if (alive) {
          setMissing(true);
          setLoading(false);
        }
      });
    }, 600);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [code]);

  const series = data ? (range === 7 ? data.series7 : range === 30 ? data.series30 : data.series90) : [];
  const rangeClicks = data ? (range === 7 ? data.clicks7 : range === 30 ? data.clicks30 : data.clicks90) : 0;

  const downloadCsv = async () => {
    if (!data) return;
    setExporting(true);
    try {
      const csv = buildClicksCsv(data.recentClicks, data.link.shortCode);
      await downloadTextFile(`shortlink-${data.link.shortCode}-analytics.csv`, csv);
      pushToast('Analytics CSV downloaded.');
    } catch {
      pushToast('Could not download the CSV. Try again.');
    } finally {
      setExporting(false);
    }
  };

  if (loading) {
    return (
      <ScreenScroll>
        <Skeleton height={120} />
        <View style={{ flexDirection: 'row', gap: 16, flexWrap: 'wrap' }}>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} height={96} style={{ flex: 1, minWidth: 140 }} />
          ))}
        </View>
        <Skeleton height={220} />
      </ScreenScroll>
    );
  }

  if (missing || !data) {
    return (
      <EmptyState
        title="This link does not exist."
        body="The short code may be mistyped, or the link was deleted."
        actionLabel="Back to My Links"
        onAction={() => router.push('/(tabs)/links')}
      />
    );
  }

  const { link } = data;
  const kpis = [
    { label: 'Total clicks', value: formatNumber(link.clicks) },
    { label: 'Unique visitors', value: formatNumber(data.uniqueVisitors) },
    { label: 'Clicks in the last 7 days', value: formatNumber(data.clicks7) },
    { label: 'Top city', value: `${data.topCity.name} (${formatNumber(data.topCity.value)})` },
  ];

  return (
    <ScreenScroll>
      <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
        <Link href="/(tabs)/links" asChild>
          <T size={14} color={colors.primary}>
            My Links
          </T>
        </Link>
        <T size={14} color={colors.secondary}>
          /
        </T>
        <T size={14} mono>
          {shortUrl(link.shortCode)}
        </T>
      </View>

      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
          <View style={{ flex: 1, minWidth: 220 }}>
            <T size={24} mono weight="bold">
              {shortUrl(link.shortCode)}
            </T>
            <T size={14} color={colors.secondary} style={{ marginTop: 4 }}>
              {link.destination}
            </T>
            <View style={{ flexDirection: 'row', gap: 12, marginTop: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <Badge status={link.status} />
              <T size={12} color={colors.secondary}>
                {`Created ${formatDate(link.createdAt)}`}
              </T>
              <T size={12} color={colors.secondary}>
                {expiryLabel(link.expiresAt)}
              </T>
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <CopyBtn text={shortUrl(link.shortCode)} small />
            <Btn label="QR code" variant="secondary" small onPress={() => setQrOpen(true)} />
            <Btn label="Edit" variant="secondary" small onPress={() => setEditOpen(true)} />
          </View>
        </View>
        <View style={{ marginTop: 16 }}>
          <T size={14} weight="medium" style={{ marginBottom: 4 }}>
            Date range
          </T>
          <ChipRow
            options={['7 days', '30 days', '90 days']}
            value={`${range} days`}
            onChange={(v) => setRange(parseInt(v, 10) as RangeKey)}
            ariaLabel="Date range"
          />
        </View>
      </Card>

      {link.clicks === 0 ? (
        <EmptyState title="No clicks yet. Share this link to see analytics here." />
      ) : (
        <>
          <View style={{ flexDirection: 'row', gap: 16, flexWrap: 'wrap' }}>
            {kpis.map((k) => (
              <Card key={k.label} style={{ flex: 1, minWidth: 140 }}>
                <T size={12} weight="semibold" color={colors.secondary}>
                  {k.label.toUpperCase()}
                </T>
                <T size={20} mono weight="bold" style={{ marginTop: 4 }}>
                  {k.value}
                </T>
              </Card>
            ))}
          </View>

          <Reveal>
            <Card>
              <T size={20} weight="semibold" style={{ marginBottom: 12 }}>
                {`Clicks over time — ${formatNumber(rangeClicks)} click${rangeClicks === 1 ? '' : 's'} in the last ${range} days`}
              </T>
              <LineChart data={series} />
            </Card>
          </Reveal>

          <View style={{ flexDirection: 'row', gap: 16, flexWrap: 'wrap' }}>
            <Card style={{ flex: 1, minWidth: 280 }}>
              <T size={18} weight="semibold" style={{ marginBottom: 12 }}>
                Devices
              </T>
              <Donut data={data.devices} centerLabel="clicks" />
            </Card>
            <Card style={{ flex: 1, minWidth: 280 }}>
              <T size={18} weight="semibold" style={{ marginBottom: 12 }}>
                Browsers
              </T>
              <BarsList data={data.browsers} />
            </Card>
          </View>

          <View style={{ flexDirection: 'row', gap: 16, flexWrap: 'wrap' }}>
            <Card style={{ flex: 1, minWidth: 280 }}>
              <TopList title="Top cities" data={data.cities} />
            </Card>
            <Card style={{ flex: 1, minWidth: 280 }}>
              <TopList title="Top referrers" data={data.referrers} />
            </Card>
          </View>

          <Reveal>
            <Card>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <T size={18} weight="semibold">
                  Recent clicks
                </T>
                <Btn label={exporting ? 'Preparing…' : 'Download CSV'} variant="secondary" small onPress={downloadCsv} disabled={exporting} />
              </View>
              {data.recentClicks.map((r, i) => (
                <View
                  key={`${r.time}-${i}`}
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    gap: 8,
                    paddingVertical: 8,
                    borderBottomWidth: i === data.recentClicks.length - 1 ? 0 : 1,
                    borderBottomColor: colors.cardBorder,
                    flexWrap: 'wrap',
                  }}
                >
                  <T size={14} mono style={{ minWidth: 120 }}>
                    {r.time}
                  </T>
                  <T size={14}>{r.city}</T>
                  <T size={14} color={colors.secondary}>
                    {r.device}
                  </T>
                  <T size={14} color={colors.secondary}>
                    {r.browser}
                  </T>
                  <T size={14} color={colors.secondary}>
                    {r.referrer}
                  </T>
                </View>
              ))}
            </Card>
          </Reveal>
        </>
      )}

      {editOpen ? <CreateLinkModal visible onClose={() => setEditOpen(false)} editing={link} /> : null}
      <QrPanel visible={qrOpen} onClose={() => setQrOpen(false)} shortCode={link.shortCode} />
    </ScreenScroll>
  );
}
