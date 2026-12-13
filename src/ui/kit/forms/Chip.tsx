import { StyleSheet, View } from 'react-native';

import { useColors } from '../../theme/scheme';
import { radius, space } from '../../theme/tokens';
import { family } from '../../theme/typography';
import { Icon, type IconName } from '../primitives/Icon';
import { type PressState, PressableBase } from '../primitives/PressableBase';
import { Text } from '../primitives/Text';

const CHIP_HEIGHT = 40;

/**
 * A rounded choice. Selected chips get a tint and a check mark, so the choice reads without
 * relying on colour. Without `onPress` it is a static tag.
 */
export function Chip({
  label,
  selected,
  onPress,
  icon,
  accessibilityRole,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
  /** `radio` for a chip in a pick-one group; defaults to a toggle `button`. */
  accessibilityRole?: 'button' | 'radio';
}) {
  const c = useColors();
  const leadingIcon = icon ?? (selected ? 'checkmark' : undefined);
  const fg = selected ? c.onPrimarySoft : c.text;

  if (!onPress) {
    return (
      <View style={[styles.chip, { backgroundColor: c.surfaceSunken, borderColor: c.surfaceSunken }]}>
        {icon ? <Icon name={icon} size="sm" /> : null}
        <Text capScale variant="bodySmall" tone="default" style={styles.label}>
          {label}
        </Text>
      </View>
    );
  }

  return (
    <PressableBase
      scaleTo={0.95}
      accessibilityRole={accessibilityRole ?? 'button'}
      accessibilityState={accessibilityRole === 'radio' ? { checked: selected } : { selected }}
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={{ top: 2, bottom: 2 }}
      style={(state: PressState) => [
        styles.chip,
        {
          backgroundColor: selected ? c.primarySoft : state.hovered ? c.surfaceSunken : c.surface,
          borderColor: selected ? c.primary : c.borderStrong,
        },
      ]}>
      {leadingIcon ? <Icon name={leadingIcon} size="sm" color={selected ? c.primary : c.textSecondary} /> : null}
      <Text capScale variant="bodySmall" color={fg} style={styles.label}>
        {label}
      </Text>
    </PressableBase>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs + space.xxs,
    paddingHorizontal: space.md + space.xxs,
    minHeight: CHIP_HEIGHT,
    borderRadius: radius.pill,
    borderWidth: 1.5,
  },
  label: { fontFamily: family.medium },
});