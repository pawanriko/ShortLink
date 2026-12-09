import React from 'react';
import { Platform, View, useWindowDimensions } from 'react-native';
import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/tabs';
import { Sidebar } from '../../src/components/AppShell';
import { T } from '../../src/components/ui';
import { DATA_SOURCE } from '../../src/config';
import { useApp } from '../../src/store';

export default function TabsLayout() {
  const { width } = useWindowDimensions();
  const { user, sessionReady } = useApp();
  const wide = width >= 900;

  // API mode: the dashboard needs a real session. Wait for the saved token
  // check, then send signed-out visitors to log in instead of showing empty
  // screens with placeholder profile data.
  if (DATA_SOURCE === 'api' && sessionReady && !user) {
    return <Redirect href={'/(auth)/login' as never} />;
  }

  // Mobile: a floating frosted pill instead of a full-width black bar.
  const floatingTabBar = {
    position: 'absolute' as const,
    left: 12,
    right: 12,
    bottom: 12,
    height: 72,
    paddingTop: 8,
    paddingBottom: 10,
    backgroundColor: 'rgba(10, 18, 34, 0.82)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(148, 163, 184, 0.24)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.2)',
    borderRadius: 20,
    overflow: 'hidden' as const,
  };

  return (
    <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column' }}>
      {wide ? <Sidebar /> : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Tabs
          screenOptions={{
            headerShown: false,
            tabBarStyle: wide
              ? { display: 'none' }
              : ({
                  ...floatingTabBar,
                  ...(Platform.OS === 'web'
                    ? {
                        backdropFilter: 'blur(18px) saturate(1.5)',
                        WebkitBackdropFilter: 'blur(18px) saturate(1.5)',
                        boxShadow: '0 12px 32px -12px rgba(2, 6, 23, 0.55)',
                      }
                    : {}),
                } as never),
            tabBarItemStyle: wide ? undefined : { borderRadius: 14 },
            tabBarActiveTintColor: '#FFFFFF',
            tabBarInactiveTintColor: '#94A3B8',
            tabBarLabelStyle: { fontFamily: 'Manrope_600SemiBold', fontSize: 12 },
            sceneStyle: wide
              ? { backgroundColor: 'transparent', padding: 24 }
              : { backgroundColor: 'transparent' },
          }}
        >
          <Tabs.Screen
            name="dashboard"
            options={{
              title: 'Dashboard',
              tabBarIcon: ({ color }) => <T size={20} color={String(color)}>▦</T>,
            }}
          />
          <Tabs.Screen
            name="links"
            options={{
              title: 'My Links',
              tabBarIcon: ({ color }) => <T size={20} color={String(color)}>↗</T>,
            }}
          />
          <Tabs.Screen
            name="settings"
            options={{
              title: 'Settings',
              tabBarIcon: ({ color }) => <T size={18} color={String(color)}>⚙</T>,
            }}
          />
        </Tabs>
      </View>
    </View>
  );
}
