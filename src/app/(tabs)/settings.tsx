import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Switch, View } from 'react-native';

import { displayName } from '@/lib/auth/workos';
import type { AppearanceSetting } from '@/lib/model';
import { remindersSupported, requestReminderPermission } from '@/lib/reminders';
import { useAuth } from '@/store/auth';
import { useCare } from '@/store/care';
import { useDrugCache } from '@/store/drugs';
import { Button, Card, Chip, confirm, Field, Notice, Screen, SectionTitle, T } from '@/ui/components';
import { Disclaimer, openLink } from '@/ui/drug-info';
import { space, useColors } from '@/ui/theme';

const APPEARANCES: { value: AppearanceSetting; label: string; icon: 'phone-portrait-outline' | 'sunny-outline' | 'moon-outline' }[] = [
  { value: 'system', label: 'System', icon: 'phone-portrait-outline' },
  { value: 'light', label: 'Light', icon: 'sunny-outline' },
  { value: 'dark', label: 'Dark', icon: 'moon-outline' },
];

export default function SettingsScreen() {
  const c = useColors();
  const settings = useCare((s) => s.settings);
  const updateSettings = useCare((s) => s.updateSettings);
  const eraseAll = useCare((s) => s.eraseAll);
  const clearDrugCache = useDrugCache((s) => s.clear);
  const cachedCount = useDrugCache((s) => Object.keys(s.profiles).length);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const authStatus = useAuth((s) => s.status);
  const user = useAuth((s) => s.user);
  const signOut = useAuth((s) => s.signOut);
  const signedIn = authStatus === 'signed-in' && user;

  const toggleReminders = async (on: boolean) => {
    if (!on) {
      updateSettings({ remindersEnabled: false });
      return;
    }
    const granted = await requestReminderPermission();
    setPermissionDenied(!granted);
    updateSettings({ remindersEnabled: granted });
  };

  return (
    <Screen>
      {signedIn ? (
        <>
          <SectionTitle>Account</SectionTitle>
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  backgroundColor: c.primarySoft,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <T variant="heading" color={c.primary}>
                  {displayName(user).charAt(0).toUpperCase()}
                </T>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <T variant="body" style={{ fontWeight: '600' }}>
                  {displayName(user)}
                </T>
                <T variant="small" selectable>
                  {user.email}
                </T>
              </View>
            </View>
            <Button
              title="Sign out"
              kind="secondary"
              icon="log-out-outline"
              onPress={async () => {
                if (
                  await confirm(
                    'Sign out?',
                    'Your people and medicines stay on this device, and come back when you sign in again.',
                    'Sign out',
                  )
                ) {
                  await signOut();
                }
              }}
            />
          </Card>
        </>
      ) : null}

      <SectionTitle>You</SectionTitle>
      <Card>
        <Field
          label="Your name"
          placeholder="Shown on doses you record"
          value={settings.caregiverName}
          onChangeText={(caregiverName) => updateSettings({ caregiverName })}
          hint="Dose records say who gave each dose."
        />
      </Card>

      <SectionTitle>Appearance</SectionTitle>
      <Card>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }} accessibilityRole="radiogroup">
          {APPEARANCES.map((a) => (
            <Chip
              key={a.value}
              label={a.label}
              icon={a.icon}
              selected={(settings.appearance ?? 'system') === a.value}
              onPress={() => updateSettings({ appearance: a.value })}
            />
          ))}
        </View>
        <T variant="small">System follows the light or dark setting of this phone or computer.</T>
      </Card>

      <SectionTitle>Reminders</SectionTitle>
      <Card>
        {remindersSupported ? (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <View style={{ flex: 1, gap: 2 }}>
                <T variant="body" style={{ fontWeight: '600' }}>
                  Dose reminders
                </T>
                <T variant="small">One notification per dose time, listing whose medicines are due.</T>
              </View>
              <Switch
                accessibilityLabel="Dose reminders"
                value={settings.remindersEnabled}
                onValueChange={toggleReminders}
                trackColor={{ true: c.primary, false: c.border }}
              />
            </View>
            {permissionDenied ? (
              <Notice tone="warning" icon="notifications-off-outline">
                Notifications are turned off for Dawa. Turn them on in the phone&apos;s Settings app.
              </Notice>
            ) : null}
          </>
        ) : (
          <T variant="muted">Reminders work in the iOS and Android apps. The web version shows the day&apos;s doses only.</T>
        )}
      </Card>

      <SectionTitle>About the drug information</SectionTitle>
      <Card>
        <T variant="body">
          Medicine names come from RxNorm (US National Library of Medicine). Side effects, warnings and interaction text
          come from FDA drug labels via openFDA, and drug classes from RxClass. Labels are matched to each medicine
          automatically and cached on this device for 30 days.
        </T>
        <Disclaimer />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          <Button title="openFDA" kind="ghost" compact icon="open-outline" onPress={() => openLink('https://open.fda.gov/apis/drug/label/')} />
          <Button title="RxNorm" kind="ghost" compact icon="open-outline" onPress={() => openLink('https://www.nlm.nih.gov/research/umls/rxnorm/')} />
          <Button title="DailyMed" kind="ghost" compact icon="open-outline" onPress={() => openLink('https://dailymed.nlm.nih.gov/')} />
        </View>
        <Button
          title={`Refresh drug information (${cachedCount} cached)`}
          kind="secondary"
          icon="refresh-outline"
          onPress={clearDrugCache}
        />
      </Card>

      <SectionTitle>Data</SectionTitle>
      <Card>
        <T variant="body">
          {signedIn
            ? 'People, medicines and dose history are stored only on this device, kept apart for each account. Signing in sends your email to WorkOS, which runs Dawa accounts. Medicine names are looked up in the public drug databases above.'
            : 'Everything is stored only on this device. Nothing is sent anywhere except medicine names, which are looked up in the public drug databases above.'}
        </T>
        {authStatus === 'disabled' && __DEV__ ? (
          <T variant="small">Accounts are off in this build. Set EXPO_PUBLIC_WORKOS_CLIENT_ID to turn on sign-in.</T>
        ) : null}
        <Button
          title="Erase all data"
          kind="danger"
          icon="trash-outline"
          onPress={async () => {
            const scope = signedIn ? ' for this account' : '';
            if (await confirm('Erase all data?', `People, medicines and dose history${scope} will be deleted from this device.`, 'Erase', true)) {
              eraseAll();
              clearDrugCache();
              router.replace('/');
            }
          }}
        />
      </Card>
      <T variant="small" style={{ textAlign: 'center' }}>{`Dawa ${Constants.expoConfig?.version ?? ''}`}</T>
    </Screen>
  );
}
