/**
 * Shells: the public floating nav + footer, and the app sidebar.
 *
 * Sidebar rule (a bug in the old build): the sidebar is full viewport
 * height and the user card is pinned to its BOTTOM via flex
 * justifyContent space-between — never floating mid-panel.
 */
import React, { useState } from 'react';
import { Platform, Pressable, View, useWindowDimensions, type ViewStyle } from 'react-native';
import { Link, router, usePathname } from 'expo-router';
import { useApp, useTheme } from '../store';
import { Btn, T } from './ui';

export function Wordmark({ dark }: { dark?: boolean }) {
  const { colors } = useTheme();
  return (
    <Link href={dark ? '/(tabs)/dashboard' : '/'} asChild>
      <Pressable style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View
          style={{
            width: 28,
            height: 28,
            borderRadius: 8,
            backgroundColor: colors.primary,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <T size={16} weight="bold" color="#FFFFFF">
            S
          </T>
        </View>
        <T size={18} weight="bold" color={dark ? '#F1F5F9' : colors.text}>
          ShortLink
        </T>
      </Pressable>
    </Link>
  );
}

// ------------------------------------------------------------ public nav ---
export function PublicNav() {
  const { colors } = useTheme();
  const { user } = useApp();
  const { width } = useWindowDimensions();
  const [menuOpen, setMenuOpen] = useState(false);
  const wide = width >= 760;
  const links = [
    { label: 'Features', href: '/#features' as const },
    { label: 'How it works', href: '/#how' as const },
    { label: 'FAQ', href: '/#faq' as const },
  ];
  return (
    <View
      style={
        {
          position: Platform.OS === 'web' ? 'sticky' : 'relative',
          top: 0,
          zIndex: 50,
          alignItems: 'center',
          paddingHorizontal: 16,
          paddingTop: 12,
        } as ViewStyle
      }
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: '100%',
          maxWidth: 1120,
          backgroundColor: colors.cardBg,
          borderWidth: 1,
          borderColor: colors.cardBorder,
          borderRadius: 999,
          paddingVertical: 8,
          paddingHorizontal: 16,
          shadowColor: colors.shadow,
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 1,
          shadowRadius: 12,
          elevation: 3,
        }}
      >
        <Wordmark />
        {wide ? (
          <View style={{ flexDirection: 'row', gap: 24 }}>
            {links.map((l) => (
              <Link key={l.label} href="/" asChild>
                <Pressable
                  onPress={() => {
                    if (Platform.OS === 'web') {
                      const id = l.href.split('#')[1];
                      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
                    }
                  }}
                >
                  <T size={14} weight="medium" color={colors.secondary}>
                    {l.label}
                  </T>
                </Pressable>
              </Link>
            ))}
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          {user ? (
            <Btn label="Dashboard" small onPress={() => router.push('/(tabs)/dashboard')} />
          ) : (
            <>
              <Btn label="Log in" variant="secondary" small onPress={() => router.push('/(auth)/login')} />
              <Btn label="Start free" small onPress={() => router.push('/(auth)/signup')} />
            </>
          )}
          {!wide ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Menu" onPress={() => setMenuOpen((o) => !o)} style={{ padding: 6 }}>
              <T size={18}>{menuOpen ? '×' : '☰'}</T>
            </Pressable>
          ) : null}
        </View>
      </View>
      {!wide && menuOpen ? (
        <View
          style={{
            width: '100%',
            maxWidth: 1120,
            marginTop: 8,
            backgroundColor: colors.cardBg,
            borderWidth: 1,
            borderColor: colors.cardBorder,
            borderRadius: 16,
            padding: 16,
            gap: 12,
          }}
        >
          {links.map((l) => (
            <Pressable
              key={l.label}
              onPress={() => {
                setMenuOpen(false);
                if (Platform.OS === 'web') {
                  document.getElementById(l.href.split('#')[1])?.scrollIntoView({ behavior: 'smooth' });
                }
              }}
            >
              <T size={16} weight="medium">
                {l.label}
              </T>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

// ---------------------------------------------------------- public footer ---
export function PublicFooter() {
  const { colors } = useTheme();
  const col = (title: string, items: { label: string; href: string }[]) => (
    <View style={{ minWidth: 140, gap: 8 }}>
      <T size={14} weight="semibold">
        {title}
      </T>
      {items.map((it) => (
        <Link key={it.label} href={it.href as never} asChild>
          <Pressable>
            <T size={14} color={colors.secondary}>
              {it.label}
            </T>
          </Pressable>
        </Link>
      ))}
    </View>
  );
  return (
    <View style={{ borderTopWidth: 1, borderTopColor: colors.cardBorder, paddingVertical: 32, paddingHorizontal: 16, marginTop: 48 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 32, maxWidth: 1120, marginHorizontal: 'auto' as const, width: '100%' }}>
        {col('Product', [
          { label: 'Features', href: '/#features' },
          { label: 'How it works', href: '/#how' },
          { label: 'FAQ', href: '/#faq' },
        ])}
        {col('Account', [
          { label: 'Log in', href: '/(auth)/login' },
          { label: 'Sign up', href: '/(auth)/signup' },
          { label: 'Settings', href: '/(tabs)/settings' },
        ])}
        {col('Legal', [
          { label: 'Privacy', href: '/privacy' },
          { label: 'Terms', href: '/terms' },
        ])}
      </View>
      <View style={{ maxWidth: 1120, marginHorizontal: 'auto' as const, width: '100%', marginTop: 24 }}>
        <T size={14} color={colors.secondary}>
          ShortLink — short links with analytics.
        </T>
        <T size={12} color={colors.secondary} style={{ marginTop: 4 }}>
          Built as a student project.
        </T>
      </View>
    </View>
  );
}

// --------------------------------------------------------------- sidebar ---
const NAV_ITEMS = [
  { label: 'Dashboard', href: '/(tabs)/dashboard', match: 'dashboard' },
  { label: 'My Links', href: '/(tabs)/links', match: 'links' },
  { label: 'Settings', href: '/(tabs)/settings', match: 'settings' },
] as const;

export function Sidebar() {
  const { user, signOut, pushToast } = useApp();
  const pathname = usePathname();
  const { colors, mode, toggleTheme } = useTheme();
  return (
    <View
      style={{
        width: 240,
        height: '100%',
        backgroundColor: colors.sidebarBg,
        paddingVertical: 20,
        paddingHorizontal: 16,
        justifyContent: 'space-between',
      }}
    >
      <View>
        <View style={{ paddingHorizontal: 4, marginBottom: 24 }}>
          <Wordmark dark />
        </View>
        <View style={{ gap: 4 }}>
          {NAV_ITEMS.map((item) => {
            const active = pathname.includes(item.match);
            return (
              <Pressable
                key={item.label}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => router.push(item.href as never)}
                style={{
                  backgroundColor: active ? colors.sidebarActive : 'transparent',
                  borderRadius: 10,
                  paddingVertical: 10,
                  paddingHorizontal: 12,
                }}
              >
                <T size={16} weight={active ? 'semibold' : 'medium'} color={active ? '#FFFFFF' : colors.sidebarText}>
                  {item.label}
                </T>
              </Pressable>
            );
          })}
        </View>
        <Pressable
          onPress={toggleTheme}
          accessibilityRole="button"
          accessibilityLabel={`Switch to ${mode === 'light' ? 'dark' : 'light'} theme`}
          style={{
            marginTop: 16,
            borderWidth: 1,
            borderColor: 'rgba(226, 232, 240, 0.25)',
            borderRadius: 10,
            paddingVertical: 10,
            paddingHorizontal: 12,
          }}
        >
          <T size={14} weight="medium" color={colors.sidebarText}>
            {mode === 'light' ? 'Dark theme' : 'Light theme'}
          </T>
        </Pressable>
      </View>
      {/* User card pinned to the bottom of the viewport-height sidebar. */}
      <View>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            backgroundColor: colors.sidebarActive,
            borderRadius: 12,
            padding: 12,
          }}
        >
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
              {user?.avatarInitial ?? 'P'}
            </T>
          </View>
          <View style={{ flex: 1 }}>
            <T size={14} weight="semibold" color="#FFFFFF">
              {user?.name ?? 'Pawan Kumar'}
            </T>
            <T size={12} color={colors.sidebarText}>
              {user?.handle ?? 'pawanriko'}
            </T>
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            signOut();
            pushToast('Signed out. See you soon.');
            router.replace('/');
          }}
          style={{ marginTop: 8, paddingVertical: 10, paddingHorizontal: 12 }}
        >
          <T size={14} weight="medium" color={colors.sidebarText}>
            Log out
          </T>
        </Pressable>
      </View>
    </View>
  );
}
