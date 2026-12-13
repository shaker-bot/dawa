import { StyleSheet } from 'react-native';

import { useColors } from '../../theme/scheme';
import { radius, size, space } from '../../theme/tokens';
import { Chevron } from '../layout/Disclosure';
import { Icon, type IconName } from '../primitives/Icon';
import { type PressState, PressableBase } from '../primitives/PressableBase';
import { Text } from '../primitives/Text';

/**
 * A text-only button that sits in line with content, its label aligned with the text around it.
 * Pass `expanded` when it shows or hides content: it then shows a turning chevron and announces
 * its state.
 */
export function InlineButton({
  label,
  onPress,
  icon,
  expanded,
}: {
  label: string;
  onPress: () => void;
  icon?: IconName;
  expanded?: boolean;
}) {
  const c = useColors();
  return (
    <PressableBase
      accessibilityRole="button"
      accessibilityState={expanded === undefined ? undefined : { expanded }}
      onPress={onPress}
      style={(state: PressState) => [
        styles.inline,
        { backgroundColor: state.hovered || state.pressed ? c.primarySoft : 'transparent' },
      ]}>
      {expanded !== undefined ? (
        <Chevron open={expanded} tone="primary" />
      ) : icon ? (
        <Icon name={icon} size="sm" tone="primary" />
      ) : null}
      <Text variant="bodySmall" tone="primary" weight="semibold">
        {label}
      </Text>
    </PressableBase>
  );
}

const styles = StyleSheet.create({
  inline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs + space.xxs,
    minHeight: size.touchSm,
    paddingHorizontal: space.sm,
    marginHorizontal: -space.sm,
    borderRadius: radius.sm,
  },
});
