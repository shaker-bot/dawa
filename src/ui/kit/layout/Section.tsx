import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';

import { type Space, space } from '../../theme/tokens';
import { HStack, VStack } from '../primitives/Stack';
import { Text } from '../primitives/Text';

/**
 * A titled part of a page, with an optional action (such as "Add") on the right. With children, the
 * title and its content are kept together with a consistent gap.
 */
export function Section({
  title,
  action,
  children,
  gap = 'md',
}: {
  title: string;
  action?: ReactNode;
  children?: ReactNode;
  gap?: Space;
}) {
  const header = (
    <HStack gap="md" justify="between" style={styles.header}>
      <Text variant="heading" accessibilityRole="header" grow>
        {title}
      </Text>
      {action}
    </HStack>
  );
  if (!children) return header;
  return (
    <VStack gap={gap}>
      {header}
      {children}
    </VStack>
  );
}

const styles = StyleSheet.create({
  // Extra air above a section separates it from the one before more than its own rows are apart.
  header: { marginTop: space.md, minHeight: space.xxl },
});
