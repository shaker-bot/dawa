import { type ReactNode, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { FadeIn } from '../../motion';
import { useColors } from '../../theme/scheme';
import { size, space } from '../../theme/tokens';
import { Icon } from '../primitives/Icon';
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

/** A titled row that expands in place to show its content, for long reference text. Fits in a ListGroup. */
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: size.touch,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  body: { paddingHorizontal: space.lg, paddingBottom: space.lg, gap: space.sm },
});
