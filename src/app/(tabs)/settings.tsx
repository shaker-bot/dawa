import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';

import { displayName } from '@/lib/auth/workos';
import { buildCareExport } from '@/lib/export';
import { deliverCareExport } from '@/lib/export-file';
import type { AppearanceSetting } from '@/lib/model';
import { remindersSupported, requestReminderPermission } from '@/lib/reminders';
import { useAuth } from '@/store/auth';
import { useCare } from '@/store/care';
import { useDrugCache } from '@/store/drugs';
import { Disclaimer, openLink } from '@/ui/drug-info';
import {
  Avatar,
  Card,
  confirm,
  Disclosure,
  Icon,
  ListGroup,
  ListItem,
  Notice,
  Screen,
  Section,
  SegmentedControl,
  type SegmentOption,
  Text,
  TextField,
  ToggleRow,
} from '@/ui/kit';
import { useColors } from '@/ui/theme';

const APPEARANCES: SegmentOption<AppearanceSetting>[] = [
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
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string>();
  const signedIn = authStatus === 'signed-in' && user;
  const synced = signedIn && canDeleteAccount;

  const exportData = async () => {
    setExporting(true);
    setExportError(undefined);
    try {
      const { people, meds, logs, settings: current } = useCare.getState();
      const at = new Date();
      const account = signedIn ? { id: user.id, email: user.email, name: displayName(user) } : undefined;
      const doc = buildCareExport({
        people,
        meds,
        logs,
        settings: current,
        account,
        exportedAt: at.toISOString(),
      });
      await deliverCareExport(doc, account?.name || current.caregiverName);
    } catch (error) {
      setExportError(
        `The data was not exported. ${error instanceof Error ? error.message : ''} Please try again.`.trim(),
      );
    } finally {
      setExporting(false);
    }
  };

  const toggleReminders = async (on: boolean) => {
    if (!on) {
      updateSettings({ remindersEnabled: false });
      return;
    }
    const granted = await requestReminderPermission();
    setPermissionDenied(!granted);
    updateSettings({ remindersEnabled: granted });
  };

  const askSignOut = async () => {
    const stays = synced
      ? 'Your people and medicines stay saved to your account, and come back when you sign in again.'
      : 'Your people and medicines stay on this device, and come back when you sign in again.';
    if (await confirm('Sign out?', stays, 'Sign out')) await signOut();
  };

  const askDeleteAccount = async () => {
    const ok = await confirm(
      'Delete your account?',
      'Your Dawa account, and the people, medicines and dose history saved to it, will be deleted from every device. This cannot be undone.',
      'Delete account',
      true,
    );
    if (!ok) return;
    setDeleting(true);
    setDeleteError(undefined);
    try {
      await deleteAccount();
    } catch (error) {
      setDeleteError(`The account was not deleted. ${error instanceof Error ? error.message : ''} Please try again.`.trim());
    } finally {
      setDeleting(false);
    }
  };

  const askErase = async () => {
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
  };

  return (
    <Screen title="Settings">
      {signedIn ? (
        <Section title="Account">
          <ListGroup>
            <ListItem
              leading={<Avatar name={displayName(user)} color={c.primary} />}
              title={displayName(user)}
              subtitle={
                <Text variant="bodySmall" selectable>
                  {user.email}
                </Text>
              }
            />
            <ListItem
              leading={<Icon name="log-out-outline" size="lg" />}
              title="Sign out"
              chevron={false}
              onPress={() => {
                void askSignOut();
              }}
            />
            {canDeleteAccount ? (
              <ListItem
                leading={<Icon name="person-remove-outline" size="lg" tone="danger" />}
                title={deleting ? 'Deleting the account…' : 'Delete account'}
                subtitle="Removes the account and its data from every device"
                destructive
                disabled={deleting}
                onPress={() => {
                  void askDeleteAccount();
                }}
              />
            ) : null}
          </ListGroup>
          {deleteError ? (
            <Notice tone="warning" icon="alert-circle-outline">
              {deleteError}
            </Notice>
          ) : null}
        </Section>
      ) : null}

      <Section title="You">
        <Card>
          <TextField
            label="Your name"
            placeholder="Shown on doses you record"
            value={settings.caregiverName}
            onChangeText={(caregiverName) => updateSettings({ caregiverName })}
            hint="Dose records say who gave each dose."
          />
        </Card>
      </Section>

      <Section title="Appearance">
        <Card>
          <SegmentedControl
            accessibilityLabel="Appearance"
            options={APPEARANCES}
            value={settings.appearance ?? 'system'}
            onChange={(appearance) => updateSettings({ appearance })}
          />
          <Text variant="bodySmall">System follows the light or dark setting of this phone or computer.</Text>
        </Card>
      </Section>

      <Section title="Reminders">
        <Card>
          {remindersSupported ? (
            <>
              <ToggleRow
                title="Dose reminders"
                description="One notification per dose time, listing whose medicines are due."
                value={settings.remindersEnabled}
                onValueChange={toggleReminders}
              />
              {permissionDenied ? (
                <Notice tone="warning" icon="notifications-off-outline">
                  Notifications are turned off for Dawa. Turn them on in the phone&apos;s Settings app.
                </Notice>
              ) : null}
            </>
          ) : (
            <Text variant="body" tone="secondary">
              Reminders work in the iOS and Android apps. The web version shows the day&apos;s doses only.
            </Text>
          )}
        </Card>
      </Section>

      <Section title="Drug information">
        <ListGroup>
          <Disclosure title="Where it comes from">
            <Text variant="body">
              Medicine names come from RxNorm, from the US National Library of Medicine. Side effects, warnings and
              interactions come from FDA drug labels through openFDA, and drug classes from RxClass. Labels are matched to
              each medicine automatically and kept on this device for 30 days.
            </Text>
            <Text variant="body">
              When you ask about published studies, Grok writes a summary from PubMed, Cochrane, ClinicalTrials.gov and
              FDA pages.
            </Text>
          </Disclosure>
          <ListItem external title="openFDA drug labels" onPress={() => openLink('https://open.fda.gov/apis/drug/label/')} />
          <ListItem external title="RxNorm" onPress={() => openLink('https://www.nlm.nih.gov/research/umls/rxnorm/')} />
          <ListItem external title="DailyMed" onPress={() => openLink('https://dailymed.nlm.nih.gov/')} />
          <ListItem
            leading={<Icon name="refresh-outline" size="lg" />}
            title="Refresh drug information"
            subtitle={`${cachedCount} ${cachedCount === 1 ? 'medicine' : 'medicines'} saved on this device`}
            chevron={false}
            onPress={clearDrugCache}
          />
        </ListGroup>
        <Disclaimer />
      </Section>

      <Section title="Your data">
        <Text variant="body">
          {synced
            ? 'Saved to your account, so it appears on every device you sign in on, and kept on this device so Dawa works offline.'
            : signedIn
              ? 'Stored only on this device, kept apart for each account.'
              : 'Stored only on this device.'}
        </Text>
        <ListGroup>
          <Disclosure title="What is sent, and where">
            <Text variant="body">
              {signedIn
                ? 'Signing in sends your email to WorkOS, which runs Dawa accounts. Medicine names are looked up in the public drug databases above.'
                : 'Nothing is sent anywhere except medicine names, which are looked up in the public drug databases above.'}
            </Text>
            <Text variant="body">
              If you ask about published studies, the medicine name and your question are sent to Grok. A person&apos;s
              name, doses and allergies are not.
            </Text>
            {authStatus === 'disabled' && __DEV__ ? (
              <Text variant="bodySmall">
                Accounts are off in this build. Set EXPO_PUBLIC_WORKOS_CLIENT_ID to turn on sign-in.
              </Text>
            ) : null}
          </Disclosure>
          <ListItem
            leading={<Icon name="download-outline" size="lg" />}
            title={exporting ? 'Exporting…' : 'Export data'}
            subtitle="A JSON file of the people, medicines and dose history"
            chevron={false}
            disabled={exporting}
            accessibilityLabel="Export data as JSON"
            onPress={() => {
              void exportData();
            }}
          />
          <ListItem
            leading={<Icon name="trash-outline" size="lg" tone="danger" />}
            title="Erase all data"
            subtitle="Deletes every person, medicine and dose record"
            destructive
            onPress={() => {
              void askErase();
            }}
          />
        </ListGroup>
        {exportError ? (
          <Notice tone="warning" icon="alert-circle-outline">
            {exportError}
          </Notice>
        ) : null}
      </Section>
      <Text variant="caption" tone="tertiary" align="center">{`Dawa ${Constants.expoConfig?.version ?? ''}`}</Text>
    </Screen>
  );
}
