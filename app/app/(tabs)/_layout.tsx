import React from 'react';
import { View, useWindowDimensions } from 'react-native';
import { Tabs } from 'expo-router/tabs';
import { Sidebar } from '../../src/components/AppShell';
import { useTheme } from '../../src/store';

export default function TabsLayout() {
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  const wide = width >= 900;

  return (
    <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column', backgroundColor: colors.pageBg }}>
      {wide ? <Sidebar /> : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Tabs
          screenOptions={{
            headerShown: false,
            tabBarStyle: wide
              ? { display: 'none' }
              : { backgroundColor: colors.sidebarBg, borderTopColor: colors.sidebarBg, height: 60, paddingBottom: 8 },
            tabBarActiveTintColor: '#FFFFFF',
            tabBarInactiveTintColor: '#94A3B8',
            tabBarLabelStyle: { fontFamily: 'Manrope_600SemiBold', fontSize: 12 },
            sceneStyle: wide ? { backgroundColor: colors.pageBg, padding: 24 } : { backgroundColor: colors.pageBg },
          }}
        >
          <Tabs.Screen name="dashboard" options={{ title: 'Dashboard' }} />
          <Tabs.Screen name="links" options={{ title: 'My Links' }} />
          <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
        </Tabs>
      </View>
    </View>
  );
}
