import { type ReactNode, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { FadeIn } from '../../motion';
import { useColors } from '../../theme/scheme';
import { radius, size, space } from '../../theme/tokens';
import { Icon, type IconName } from '../primitives/Icon';
import { type PressState, PressableBase, webTransformTransition } from '../primitives/PressableBase';
import { Text } from '../primitives/Text';

/** A chevron that turns to show whether something is open. */
export function Chevron({ open, tone = 'secondary' }: { open: boolean; tone?: 'secondary' | 'primary' }) {
  return (
    <View style={[{ transform: [{ rotate: open ? '180deg' : '0deg' }] }, webTransformTransition]}>
      <Icon name="chevron-down" size="sm" tone={tone} />
    </View>
  );
}

/**
 * An inline text button that shows or hides content placed elsewhere, such as quoted label text
 * under a finding. Pair it with your own `open` state.
 */
export function DisclosureButton({
  open,
  onToggle,
  label,
  openLabel,
  icon,
}: {
  open: boolean;
  onToggle: () => void;
  label: string;
  openLabel?: string;
  /** Shown instead of the chevron, for buttons that open something rather than expand in place. */
  icon?: IconName;
}) {
  const c = useColors();
  return (
    <PressableBase
      scaleTo={0.97}
      accessibilityRole="button"
      accessibilityState={icon ? undefined : { expanded: open }}
      onPress={onToggle}
      style={(state: PressState) => [styles.inline, { opacity: state.pressed ? 0.7 : 1 }, state.hovered && { backgroundColor: c.primarySoft }]}>
      {icon ? <Icon name={icon} size="sm" tone="primary" /> : <Chevron open={open} tone="primary" />}
      <Text variant="bodySmall" tone="primary" weight="semibold">
        {open && openLabel ? openLabel : label}
      </Text>
    </PressableBase>
  );
}

/** A titled row that expands in place to show its content, for long reference text. */
export function Disclosure({
  title,
  trailing,
  children,
  defaultOpen = false,
}: {
  title: string;
  trailing?: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
}) {
  const c = useColors();
  const [open, setOpen] = useState(defaultOpen);
  return (
    <View>
      <PressableBase
        scaleTo={1}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((v) => !v)}
        style={(state: PressState) => [
          styles.header,
          { backgroundColor: state.pressed ? c.surfaceSunken : state.hovered ? c.background : 'transparent' },
        ]}>
        <Text variant="body" weight="semibold" grow>
          {title}
        </Text>
        {trailing}
        <Chevron open={open} />
      </PressableBase>
      {open ? <FadeIn style={styles.body}>{children}</FadeIn> : null}
    </View>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: size.touch,
    paddingHorizontal: space.lg,
  },
  body: { paddingHorizontal: space.lg, paddingBottom: space.lg, gap: space.sm },
});
