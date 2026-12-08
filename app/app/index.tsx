/**
 * Landing page: hero + working shortener widget, proof strip, tagline
 * reveal (real spaces between words), benefits, how it works, analytics
 * preview, FAQ, final CTA, footer.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, ScrollView, View } from 'react-native';
import { api } from '../src/api/client';
import { PublicFooter, PublicNav } from '../src/components/AppShell';
import { BarChart } from '../src/components/charts';
import { ShortenerWidget } from '../src/components/ShortenerWidget';
import { useReducedMotion, useTheme } from '../src/store';
import { formatNumber } from '../src/lib/format';
import { Btn, Card, Reveal, T } from '../src/components/ui';

const TAGLINE = 'A link is only useful if you know what it did. ShortLink shows you.';

function TaglineReveal() {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const words = TAGLINE.split(' ');
  const [opacities] = useState(() => words.map(() => new Animated.Value(reduced ? 1 : 0.3)));
  const wrapRef = useRef<any>(null);
  const done = useRef(false);

  useEffect(() => {
    const run = () => {
      if (done.current) return;
      done.current = true;
      if (reduced) {
        opacities.forEach((o) => o.setValue(1));
        return;
      }
      Animated.stagger(
        90,
        opacities.map((o) => Animated.timing(o, { toValue: 1, duration: 500, useNativeDriver: true })),
      ).start();
    };
    if (Platform.OS === 'web' && !reduced && typeof IntersectionObserver !== 'undefined') {
      const node = wrapRef.current as unknown as Element | null;
      if (node) {
        const ob = new IntersectionObserver(
          (entries) => {
            if (entries.some((e) => e.isIntersecting)) {
              run();
              ob.disconnect();
            }
          },
          { threshold: 0.4 },
        );
        ob.observe(node);
        return () => ob.disconnect();
      }
    }
    run();
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View ref={wrapRef} style={{ maxWidth: 680, alignSelf: 'center' }}>
      <T size={30} weight="semibold" center style={{ lineHeight: 40 }}>
        {words.map((w, i) => (
          <React.Fragment key={i}>
            {i > 0 ? ' ' : ''}
            <Animated.Text
              style={{
                opacity: opacities[i],
                fontFamily: 'Manrope_600SemiBold',
                fontSize: 30,
                lineHeight: 40,
                color: colors.text,
              }}
            >
              {w}
            </Animated.Text>
          </React.Fragment>
        ))}
      </T>
    </View>
  );
}

const BENEFITS = [
  { icon: '↗', title: 'Short and easy to share', body: 'A short link fits in a bio, a chat, and a poster, and people actually type it.' },
  { icon: '▦', title: 'See every click', body: 'Total clicks, clicks over time, and the device, browser, city, and referrer behind each one.' },
  { icon: '✎', title: 'Change it later', body: 'Fix a typo in the destination or set a new expiry without sending a new link.' },
  { icon: '▣', title: 'QR codes included', body: 'Every short link gets a QR code you can print, download, and track like a link.' },
];

const STEPS = [
  { n: '1', title: 'Paste your long link', body: 'Add a custom ending and an expiry if you want one.' },
  { n: '2', title: 'Share the short link', body: 'Post it anywhere. The QR code works for print too.' },
  { n: '3', title: 'Watch the clicks come in', body: 'Open the dashboard to see clicks by day, device, city, and referrer.' },
];

const FAQ = [
  { q: 'Is ShortLink free?', a: 'Yes. The free plan covers everyday use: short links, QR codes, and analytics on your dashboard.' },
  { q: 'Do short links expire?', a: 'Only if you set an expiry. Without one, a link stays active until you delete or disable it.' },
  { q: 'Can I change where a short link goes?', a: 'Yes. Edit the destination any time from My Links. The short link stays the same.' },
  { q: 'What does the dashboard show?', a: 'Total clicks, unique visitors, clicks over time, and breakdowns by device, browser, city, and referrer.' },
  { q: 'Do I get a QR code?', a: 'Every short link gets one. Download it as a PNG from the link page.' },
  { q: 'Can I use my own ending?', a: 'Yes. Pick a custom ending when you create the link, for example short.link/resume. If it is taken, pick another.' },
  { q: 'What happens when a link expires?', a: 'Visitors see a simple page that says the link has expired. You can extend it from My Links.' },
  { q: 'Is my data private?', a: 'Your links and analytics belong to your account only. Other users cannot see them.' },
];

function Section({ title, children, id }: { title?: string; children: React.ReactNode; id?: string }) {
  const { colors } = useTheme();
  return (
    <View
      nativeID={id}
      style={{ maxWidth: 1120, width: '100%', alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 40 }}
    >
      {title ? (
        <Reveal>
          <T size={30} weight="semibold" center style={{ lineHeight: 36, marginBottom: 24, color: colors.text }}>
            {title}
          </T>
        </Reveal>
      ) : null}
      {children}
    </View>
  );
}

export default function Landing() {
  const { colors } = useTheme();
  const [stats, setStats] = useState<{ totalClicks: number; activeLinks: number; topReferrer: string } | null>(null);
  const [weekly, setWeekly] = useState<{ day: string; clicks: number }[]>([]);
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const scrollRef = useRef<any>(null);

  useEffect(() => {
    api.getAccountStats().then((s) => setStats({ totalClicks: s.totalClicks, activeLinks: s.activeLinks, topReferrer: s.topReferrer })).catch(() => undefined);
    api.getWeeklyClicks().then(setWeekly).catch(() => undefined);
  }, []);

  const scrollToTop = () => {
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  return (
    <ScrollView ref={scrollRef} style={{ flex: 1, backgroundColor: colors.pageBg }}>
      {Platform.OS === 'web'
        ? // Skip-to-content link (web only).
          React.createElement(
            'a',
            {
              href: '#main-content',
              style: { position: 'absolute', left: 16, top: -48, zIndex: 100, background: '#2563EB', color: '#fff', padding: '8px 12px', borderRadius: 8 },
              onFocus: (e: React.FocusEvent<HTMLElement>) => {
                (e.target as HTMLElement).style.top = '8px';
              },
              onBlur: (e: React.FocusEvent<HTMLElement>) => {
                (e.target as HTMLElement).style.top = '-48px';
              },
            },
            'Skip to content',
          )
        : null}
      <PublicNav />
      <View
        nativeID="main-content"
        style={{ maxWidth: 1120, width: '100%', alignSelf: 'center', paddingHorizontal: 16, paddingTop: 48 }}
      >
        <View style={{ alignItems: 'center', maxWidth: 680, alignSelf: 'center', width: '100%' }}>
          <T size={48} weight="semibold" center style={{ lineHeight: 52 }}>
            Short links that show you every click
          </T>
          <T size={16} color={colors.secondary} center style={{ marginTop: 16, lineHeight: 24 }}>
            Paste a long link, get a short one, and see who clicked it, from which device and city, on one dashboard.
          </T>
          <View style={{ marginTop: 24, flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <Btn label="Shorten a link free" onPress={scrollToTop} />
          </View>
          <T size={14} color={colors.secondary} style={{ marginTop: 8 }}>
            No card needed
          </T>
        </View>
        <View style={{ maxWidth: 680, width: '100%', alignSelf: 'center', marginTop: 32 }}>
          <ShortenerWidget />
        </View>
        <T size={14} color={colors.secondary} center style={{ marginTop: 32 }}>
          Made for creators, students, startups, and small teams
        </T>
      </View>

      <Section>
        <TaglineReveal />
      </Section>

      <Section title="Why short links beat long ones" id="features">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
          {BENEFITS.map((b, i) => (
            <Reveal key={b.title} delay={i * 60} style={{ flex: 1, minWidth: 220 }}>
              <Card style={{ height: '100%' }}>
                <T size={24} color={colors.teal}>
                  {b.icon}
                </T>
                <T size={18} weight="medium" style={{ marginTop: 8 }}>
                  {b.title}
                </T>
                <T size={16} color={colors.secondary} style={{ marginTop: 4, lineHeight: 24 }}>
                  {b.body}
                </T>
              </Card>
            </Reveal>
          ))}
        </View>
      </Section>

      <Section title="Three steps to a tracked link" id="how">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
          {STEPS.map((s, i) => (
            <Reveal key={s.n} delay={i * 60} style={{ flex: 1, minWidth: 220 }}>
              <Card style={{ height: '100%' }}>
                <View
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 18,
                    backgroundColor: colors.primary,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <T size={16} weight="bold" color="#FFFFFF">
                    {s.n}
                  </T>
                </View>
                <T size={18} weight="medium" style={{ marginTop: 12 }}>
                  {s.title}
                </T>
                <T size={16} color={colors.secondary} style={{ marginTop: 4, lineHeight: 24 }}>
                  {s.body}
                </T>
              </Card>
            </Reveal>
          ))}
        </View>
      </Section>

      <Section title="Your dashboard, at a glance">
        <Reveal>
          <Card>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
              {[
                { label: 'Total clicks', value: stats ? formatNumber(stats.totalClicks) : '—', sub: 'Across 8 links' },
                { label: 'Active links', value: stats ? String(stats.activeLinks) : '—', sub: '1 expired' },
                { label: 'Top referrer', value: stats?.topReferrer ?? '—', sub: '2,418 clicks from LinkedIn' },
              ].map((s) => (
                <View key={s.label} style={{ flex: 1, minWidth: 160 }}>
                  <T size={12} weight="semibold" color={colors.secondary}>
                    {s.label.toUpperCase()}
                  </T>
                  <T size={24} mono weight="bold" style={{ marginTop: 4 }}>
                    {s.value}
                  </T>
                  <T size={12} color={colors.secondary} style={{ marginTop: 2 }}>
                    {s.sub}
                  </T>
                </View>
              ))}
            </View>
            <View style={{ marginTop: 24 }}>
              <T size={16} weight="semibold" style={{ marginBottom: 12 }}>
                Clicks this week
              </T>
              {weekly.length > 0 ? <BarChart data={weekly.map((w) => ({ label: w.day, value: w.clicks }))} highlightIndex={5} /> : null}
            </View>
            <T size={12} color={colors.secondary} style={{ marginTop: 16 }}>
              Sample data from a demo account.
            </T>
          </Card>
        </Reveal>
      </Section>

      <Section title="Frequently asked questions" id="faq">
        <View style={{ maxWidth: 680, width: '100%', alignSelf: 'center', gap: 8 }}>
          {FAQ.map((f, i) => {
            const open = openFaq === i;
            return (
              <Card key={f.q} pad={12}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: open }}
                  onPress={() => setOpenFaq(open ? null : i)}
                  style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}
                >
                  <T size={16} weight="medium" style={{ flex: 1 }}>
                    {f.q}
                  </T>
                  <T size={18} color={colors.secondary}>
                    {open ? '−' : '+'}
                  </T>
                </Pressable>
                {open ? (
                  <T size={16} color={colors.secondary} style={{ marginTop: 8, lineHeight: 24 }}>
                    {f.a}
                  </T>
                ) : null}
              </Card>
            );
          })}
        </View>
      </Section>

      <View style={{ alignItems: 'center', paddingVertical: 32, paddingHorizontal: 16 }}>
        <Btn label="Shorten a link free" onPress={scrollToTop} />
      </View>
      <PublicFooter />
    </ScrollView>
  );
}
