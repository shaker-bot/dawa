import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Appearance, Platform, StyleSheet, View } from 'react-native';

import { configureReminderHandling, remindersSupported, syncReminders } from '@/lib/reminders';
import { useCare } from '@/store/care';
import { useDrugCache } from '@/store/drugs';
import { useAppFonts } from '@/ui/fonts';
import { family, useColors, useScheme } from '@/ui/theme';

SplashScreen.preventAutoHideAsync().catch(() => undefined);
configureReminderHandling();

function isHydrated() {
  return useCare.persist.hasHydrated() && useDrugCache.persist.hasHydrated();
}

function useHydrated(): boolean {
  const [hydrated, setHydrated] = useState(isHydrated);
  useEffect(() => {
    const check = () => setHydrated(isHydrated());
    const unsubscribers = [useCare.persist.onFinishHydration(check), useDrugCache.persist.onFinishHydration(check)];
    check();
    return () => unsubscribers.forEach((u) => u());
  }, []);
  return hydrated;
}

/** Re-schedules reminders shortly after medicines, people or the reminder setting change. */
function useReminderSync(enabled: boolean) {
  const meds = useCare((s) => s.meds);
  const people = useCare((s) => s.people);
  const remindersOn = useCare((s) => s.settings.remindersEnabled);
  useEffect(() => {
    if (!enabled || !remindersSupported) return;
    const timer = setTimeout(() => {
      syncReminders(meds, people, remindersOn).catch(() => undefined);
    }, 800);
    return () => clearTimeout(timer);
  }, [enabled, meds, people, remindersOn]);
}

/**
 * Applies the Appearance setting outside React too: native alerts, keyboards and pickers on iOS and
 * Android, and the page background and form controls in browsers.
 */
function useApplyAppearance(scheme: 'light' | 'dark', background: string) {
  const appearance = useCare((s) => s.settings.appearance ?? 'system');
  useEffect(() => {
    if (Platform.OS !== 'web') {
      Appearance.setColorScheme?.(appearance === 'system' ? 'auto' : appearance);
    }
  }, [appearance]);
  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.documentElement.style.colorScheme = scheme;
      document.body.style.backgroundColor = background;
    }
  }, [scheme, background]);
}

export default function RootLayout() {
  const scheme = useScheme();
  const c = useColors();
  const hydrated = useHydrated();
  const fontsReady = useAppFonts();
  const ready = hydrated && fontsReady;
  useReminderSync(hydrated);
  useApplyAppearance(scheme, c.background);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);

  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const theme = {
    ...base,
    colors: { ...base.colors, primary: c.primary, background: c.background, card: c.card, text: c.text, border: c.border },
  };

  return (
    <ThemeProvider value={theme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerTintColor: c.primary,
          headerTitleStyle: { color: c.text, fontFamily: family.display, fontSize: 20 },
          headerBackTitleStyle: { fontFamily: family.sansMedium },
          headerStyle: { backgroundColor: c.background },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: c.background },
          headerBackTitle: 'Back',
        }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Today' }} />
        <Stack.Screen name="person/new" options={{ title: 'Add a person', presentation: 'modal' }} />
        <Stack.Screen name="person/[id]/index" options={{ title: '' }} />
        <Stack.Screen name="person/[id]/edit" options={{ title: 'Edit person', presentation: 'modal' }} />
        <Stack.Screen name="person/[id]/safety" options={{ title: 'Safety check' }} />
        <Stack.Screen name="med/add" options={{ title: 'Add a medicine' }} />
        <Stack.Screen name="med/[id]/index" options={{ title: '' }} />
        <Stack.Screen name="med/[id]/edit" options={{ title: 'Edit medicine', presentation: 'modal' }} />
      </Stack>
      {/* Covers the first frame on the web, where there is no splash screen, until saved data and fonts have loaded. */}
      {!ready ? <View style={[StyleSheet.absoluteFill, { backgroundColor: c.background }]} /> : null}
    </ThemeProvider>
  );
}
