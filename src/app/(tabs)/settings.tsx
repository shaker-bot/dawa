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
import { Button, Card, Chip, confirm, Field, Monogram, Notice, Screen, SectionTitle, T } from '@/ui/components';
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
  const canDeleteAccount = useAuth((s) => s.canDeleteAccount);
  const deleteAccount = useAuth((s) => s.deleteAccount);
  const [deleteError, setDeleteError] = useState<string>();
  const [deleting, setDeleting] = useState(false);
  const signedIn = authStatus === 'signed-in' && user;
  const synced = signedIn && canDeleteAccount;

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
    <Screen title="Settings" eyebrow="This device">
      {signedIn ? (
        <>
          <SectionTitle>Account</SectionTitle>
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <Monogram name={displayName(user)} color={c.primary} size={44} />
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
                    synced
                      ? 'Your people and medicines stay saved to your account, and come back when you sign in again.'
                      : 'Your people and medicines stay on this device, and come back when you sign in again.',
                    'Sign out',
                  )
                ) {
                  await signOut();
                }
              }}
            />
            {canDeleteAccount ? (
              <Button
                title="Delete account"
                kind="danger"
                icon="person-remove-outline"
                loading={deleting}
                onPress={async () => {
                  if (
                    !(await confirm(
                      'Delete your account?',
                      'Your Dawa account, and the people, medicines and dose history saved to it, will be deleted from every device. This cannot be undone.',
                      'Delete account',
                      true,
                    ))
                  ) {
                    return;
                  }
                  setDeleting(true);
                  setDeleteError(undefined);
                  try {
                    await deleteAccount();
                  } catch (error) {
                    setDeleteError(
                      `The account was not deleted. ${error instanceof Error ? error.message : ''} Please try again.`.trim(),
                    );
                  } finally {
                    setDeleting(false);
                  }
                }}
              />
            ) : null}
            {deleteError ? (
              <Notice tone="warning" icon="alert-circle-outline">
                {deleteError}
              </Notice>
            ) : null}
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
          {synced
            ? 'People, medicines and dose history are saved to your account, so they appear on every device you sign in on, and kept on this device so Dawa works offline. Signing in sends your email to WorkOS, which runs Dawa accounts. Medicine names are looked up in the public drug databases above.'
            : signedIn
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
            const where = synced
              ? ' for this account will be deleted from this device and from your account'
              : signedIn
                ? ' for this account will be deleted from this device'
                : ' will be deleted from this device';
            if (await confirm('Erase all data?', `People, medicines and dose history${where}.`, 'Erase', true)) {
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
