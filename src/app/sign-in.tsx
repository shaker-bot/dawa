import { Ionicons } from '@expo/vector-icons';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/store/auth';
import { Button, Card, Notice, Screen, T } from '@/ui/components';
import { radius, space, useColors } from '@/ui/theme';

const POINTS: { icon: 'today-outline' | 'shield-checkmark-outline' | 'phone-portrait-outline'; text: string }[] = [
  { icon: 'today-outline', text: 'Every dose for everyone you look after, in one list' },
  { icon: 'shield-checkmark-outline', text: 'Side effects and interactions from FDA labels' },
];

export default function SignInScreen() {
  const c = useColors();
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
      <View style={{ gap: space.lg, paddingTop: insets.top + space.xl }}>
        <View style={{ gap: space.sm }}>
          <View
            style={{
              width: 56,
              height: 56,
              borderRadius: radius.md,
              backgroundColor: c.primarySoft,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Ionicons name="medkit-outline" size={30} color={c.primary} />
          </View>
          <T variant="hero">Dawa</T>
          <T variant="muted">Medicines for the people you care for.</T>
        </View>

        <Card style={{ gap: space.md }}>
          {points.map((p) => (
            <View key={p.icon} style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
              <Ionicons name={p.icon} size={22} color={c.primary} />
              <T variant="body" style={{ flex: 1 }}>
                {p.text}
              </T>
            </View>
          ))}
        </Card>

        {error ? (
          <Notice tone="warning" icon="alert-circle-outline">
            {error}
          </Notice>
        ) : null}

        <View style={{ gap: space.sm }}>
          <Button title="Create an account" icon="person-add-outline" loading={busy} onPress={() => signIn('sign-up')} />
          <Button title="Sign in" kind="secondary" icon="log-in-outline" disabled={busy} onPress={() => signIn('sign-in')} />
        </View>
        <T variant="small">Sign-in is handled by WorkOS. Dawa never sees your password.</T>
      </View>
    </Screen>
  );
}
