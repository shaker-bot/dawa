import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/store/auth';
import { Button, Card, HStack, IconTile, type IconName, Notice, Screen, Text, VStack } from '@/ui/kit';
import { space } from '@/ui/theme';

const POINTS: { icon: IconName; text: string }[] = [
  { icon: 'today-outline', text: 'Every dose for everyone you look after, in one list' },
  { icon: 'shield-checkmark-outline', text: 'Side effects and interactions from FDA labels' },
];

export default function SignInScreen() {
  const insets = useSafeAreaInsets();
  const busy = useAuth((s) => s.busy);
  const error = useAuth((s) => s.error);
  const signIn = useAuth((s) => s.signIn);
  const synced = useAuth((s) => s.canDeleteAccount);
  const points = [
    ...POINTS,
    { icon: 'phone-portrait-outline' as const, text: synced ? 'Medicine lists follow you to every device' : 'Medicine lists are stored on this device' },
  ];

  return (
    <Screen>
      <View style={[styles.page, { paddingTop: insets.top + space.xxl }]}>
        <VStack gap="md">
          <IconTile icon="medkit" tileSize={64} />
          <VStack gap="xs">
            <Text variant="display">Dawa</Text>
            <Text variant="body" tone="secondary">
              Medicines for the people you care for.
            </Text>
          </VStack>
        </VStack>

        <Card gap="lg">
          {points.map((p) => (
            <HStack key={p.icon} gap="md">
              <IconTile icon={p.icon} tone="accent" tileSize={40} />
              <Text variant="body" grow>
                {p.text}
              </Text>
            </HStack>
          ))}
        </Card>

        {error ? (
          <Notice tone="warning" icon="alert-circle-outline">
            {error}
          </Notice>
        ) : null}

        <VStack gap="sm">
          <Button title="Create an account" icon="person-add-outline" loading={busy} onPress={() => signIn('sign-up')} />
          <Button title="Sign in" kind="secondary" icon="log-in-outline" disabled={busy} onPress={() => signIn('sign-in')} />
        </VStack>
        <Text variant="bodySmall" align="center">
          Sign-in is handled by WorkOS. Dawa never sees your password.
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { gap: space.xl },
});
