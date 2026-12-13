import { StyleSheet, View } from 'react-native';

import { useColors } from '../../theme/scheme';
import { radius, size, space } from '../../theme/tokens';
import { family } from '../../theme/typography';
import { Icon, type IconName } from '../primitives/Icon';
import { type PressState, PressableBase } from '../primitives/PressableBase';
import { Text } from '../primitives/Text';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: IconName;
}

/** A pick-one control for two to four short options, such as Light, Dark and System. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
}: {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel: string;
}) {
  const c = useColors();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel} style={[styles.track, { backgroundColor: c.surfaceSunken }]}>
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <PressableBase
            key={o.value}
            scaleTo={0.97}
            containerStyle={styles.slot}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={o.label}
            onPress={() => onChange(o.value)}
            style={(state: PressState) => [
              styles.segment,
              selected
                ? { backgroundColor: c.surface, boxShadow: c.shadowCard }
                : { backgroundColor: state.hovered ? c.border : 'transparent' },
            ]}>
            {o.icon ? <Icon name={o.icon} size="sm" tone={selected ? 'primary' : 'secondary'} /> : null}
            <Text capScale variant="bodySmall" tone={selected ? 'default' : 'secondary'} style={selected ? styles.selected : styles.label}>
              {o.label}
            </Text>
          </PressableBase>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', padding: space.xs, borderRadius: radius.md, gap: space.xs },
  slot: { flex: 1 },
  segment: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs + space.xxs,
    minHeight: size.touchSm,
    paddingHorizontal: space.sm,
    borderRadius: radius.sm,
  },
  label: { fontFamily: family.medium },
  selected: { fontFamily: family.semibold },
});
