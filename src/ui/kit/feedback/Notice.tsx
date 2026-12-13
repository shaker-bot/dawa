import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { useColors } from '../../theme/scheme';
import { type Tone, toneColors } from '../../theme/status';
import { radius, space } from '../../theme/tokens';
import { Icon, type IconName } from '../primitives/Icon';
import { VStack } from '../primitives/Stack';
import { Text } from '../primitives/Text';

export type NoticeTone = 'danger' | 'warning' | 'info' | 'success';

const toneFor: Record<NoticeTone, Tone> = { danger: 'danger', warning: 'warning', info: 'neutral', success: 'success' };

/** A tinted message: a warning, a reassurance or a note. `action` sits under the text. */
export function Notice({
  tone,
  icon,
  title,
  children,
  action,
}: {
  tone: NoticeTone;
  icon?: IconName;
  title?: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  const c = useColors();
  const { fg, bg } = toneColors(toneFor[tone], c);
  return (
    <View style={[styles.notice, { backgroundColor: bg }]}>
      {icon ? <Icon name={icon} size="lg" color={fg} /> : null}
      <VStack gap="xs" grow>
        {title ? (
          <Text variant="body" weight="semibold" color={fg}>
            {title}
          </Text>
        ) : null}
        {typeof children === 'string' ? <Text variant="body">{children}</Text> : children}
        {action ? <View style={styles.action}>{action}</View> : null}
      </VStack>
    </View>
  );
}

const styles = StyleSheet.create({
  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, padding: space.lg, borderRadius: radius.lg },
  // Lines a ghost button's label up with the text above it.
  action: { alignItems: 'flex-start', marginLeft: -space.md },
});
