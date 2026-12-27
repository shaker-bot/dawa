import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useSyncExternalStore } from 'react';
import { Appearance, Platform, StyleSheet, View } from 'react-native';

import { configureReminderHandling, remindersSupported, syncReminders } from '@/lib/reminders';
import { useAuth } from '@/store/auth';
import { useCare } from '@/store/care';
import { useDrugCache } from '@/store/drugs';
import { useAppFonts } from '@/ui/fonts';
import { ConfirmHost } from '@/ui/kit';
import { SideRail } from '@/ui/side-rail';
import { family, typeScale, useColors, useScheme, useWide } from '@/ui/theme';

SplashScreen.preventAutoHideAsync().catch(() => undefined);
configureReminderHandling();

const subscribeDrugCache = (onChange: () => void) => useDrugCache.persist.onFinishHydration(onChange);
const drugCacheHydrated = () => useDrugCache.persist.hasHydrated();

/** True once the saved session is restored, the account's data is open and the drug cache has loaded. */
function useReady(): boolean {
  const authReady = useAuth((s) => s.status !== 'loading');
  const drugsReady = useSyncExternalStore(subscribeDrugCache, drugCacheHydrated, drugCacheHydrated);
  useEffect(() => {
    void useAuth.getState().start();
  }, []);
  return authReady && drugsReady;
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
  const dataReady = useReady();
  const fontsReady = useAppFonts();
  const ready = dataReady && fontsReady;
  const status = useAuth((s) => s.status);
  // While the saved session loads, keep the requested screen (hidden under the cover below) so a
  // reload or deep link stays where it was. Only a confirmed sign-out switches to sign-in.
  const showApp = status !== 'signed-out';
  const wide = useWide();
  useReminderSync(dataReady && showApp);
  useApplyAppearance(scheme, c.background);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);

  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const theme = {
    ...base,
    colors: { ...base.colors, primary: c.primary, background: c.background, card: c.surface, text: c.text, border: c.border },
  };

  return (
    <ThemeProvider value={theme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <View style={styles.shell}>
        {/* The rail takes this slot on wide screens only. The Stack stays in the next one either way. */}
        {wide && showApp && ready ? <SideRail /> : null}
        <View style={styles.main}>
          <Stack
            screenOptions={{
              // Wide screens keep the side rail instead: each page draws its own Back link (Screen's `nav`).
              headerShown: !wide,
              headerTintColor: c.primary,
              headerTitleStyle: { color: c.text, fontFamily: family.bold, fontSize: typeScale.heading.fontSize },
              headerBackTitleStyle: { fontFamily: family.medium, fontSize: typeScale.body.fontSize },
              headerStyle: { backgroundColor: c.background },
              headerShadowVisible: false,
              contentStyle: { backgroundColor: c.background },
              headerBackTitle: 'Back',
            }}>
            <Stack.Protected guard={showApp} redirectTo="sign-in">
              <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Today' }} />
              <Stack.Screen name="person/new" options={{ title: 'Add a person', presentation: 'modal' }} />
              <Stack.Screen name="person/[id]/index" options={{ title: '' }} />
              <Stack.Screen name="person/[id]/edit" options={{ title: 'Edit person', presentation: 'modal' }} />
              <Stack.Screen name="person/[id]/safety" options={{ title: 'Safety check' }} />
              <Stack.Screen name="med/add" options={{ title: 'Add a medicine' }} />
              <Stack.Screen name="med/[id]/index" options={{ title: '' }} />
              <Stack.Screen name="med/[id]/edit" options={{ title: 'Edit medicine', presentation: 'modal' }} />
            </Stack.Protected>
            <Stack.Protected guard={!showApp} redirectTo="(tabs)">
              <Stack.Screen name="sign-in" options={{ headerShown: false, title: 'Sign in' }} />
            </Stack.Protected>
            <Stack.Screen name="callback" options={{ headerShown: false }} />
          </Stack>
        </View>
      </View>
      <ConfirmHost />
      {/* Covers the first frame on the web, where there is no splash screen, until saved data and fonts have loaded. */}
      {!ready ? <View style={[StyleSheet.absoluteFill, { backgroundColor: c.background }]} /> : null}
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  shell: { flex: 1, flexDirection: 'row' },
  main: { flex: 1, minWidth: 0 },
});
