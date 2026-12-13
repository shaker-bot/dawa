import { StyleSheet, View } from 'react-native';

import type { SlotState } from '@/lib/schedule';

import { useColors } from '../../theme/scheme';
import { doseStatus, type Tone, toneColors } from '../../theme/status';
import { radius, space } from '../../theme/tokens';
import { family } from '../../theme/typography';
import { Icon, type IconName } from '../primitives/Icon';
import { Text } from '../primitives/Text';

/** A short status label in a soft pill. */
export function Badge({ label, tone = 'neutral', icon }: { label: string; tone?: Tone; icon?: IconName }) {
  const c = useColors();
  const { fg, bg } = toneColors(tone, c);
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      {icon ? <Icon name={icon} size={14} color={fg} /> : null}
      <Text capScale variant="caption" color={fg} style={styles.label}>
        {label}
      </Text>
    </View>
  );
}

/** A dose's state (given, due, late…) as a badge with an icon, so it reads without colour too. */
export function StatusPill({ state, time }: { state: SlotState; time: string }) {
  const c = useColors();
  const s = doseStatus(state, c, time);
  return <Badge label={s.label} tone={s.tone} icon={s.icon} />;
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    borderRadius: radius.pill,
    paddingHorizontal: space.sm + space.xxs,
    paddingVertical: space.xxs + 1,
    alignSelf: 'flex-start',
  },
  label: { fontFamily: family.semibold },
});
