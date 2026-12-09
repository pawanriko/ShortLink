import React from 'react';
import { View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  useFonts,
} from '@expo-google-fonts/manrope';
import { JetBrainsMono_400Regular, JetBrainsMono_700Bold, useFonts as useMonoFonts } from '@expo-google-fonts/jetbrains-mono';
import { AppProvider, ThemeProvider, useTheme } from '../src/store';
import { ToastHost } from '../src/components/ui';
import { Ambient } from '../src/components/ambient';

function RootNav() {
  const { mode, colors } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: colors.pageBg }}>
      <Ambient />
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <View style={{ flex: 1, zIndex: 1 }}>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: 'transparent' },
            animation: 'fade',
          }}
        >
          <Stack.Screen name="index" />
          <Stack.Screen name="(auth)" />
          <Stack.Screen name="reset-password" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="links/[code]" />
          <Stack.Screen name="privacy" />
          <Stack.Screen name="terms" />
          <Stack.Screen name="help" />
          <Stack.Screen name="+not-found" />
        </Stack>
      </View>
      <ToastHost />
    </View>
  );
}

export default function RootLayout() {
  // Load the fonts in the background and render immediately. Blocking the
  // whole tree on these promises left a blank page on web when a font fetch
  // stalled; the system font is used for the first frame instead.
  useFonts({
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
  });
  useMonoFonts({
    JetBrainsMono_400Regular,
    JetBrainsMono_700Bold,
  });
  return (
    <ThemeProvider>
      <AppProvider>
        <RootNav />
      </AppProvider>
    </ThemeProvider>
  );
}
