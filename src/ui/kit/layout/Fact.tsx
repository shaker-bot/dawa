import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';

import { space } from '../../theme/tokens';
import { HStack } from '../primitives/Stack';
import { Text } from '../primitives/Text';

/**
 * One fact as a label and its value side by side, both at reading size, such as "Dose  1 tablet".
 * Put several in a ListGroup so they share one sheet with a rule between each.
 */
export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <HStack gap="md" align="start" wrap style={styles.row}>
      <Text variant="body" tone="secondary" style={styles.label}>
        {label}
      </Text>
      {typeof children === 'string' ? (
        <Text variant="body" weight="medium" grow>
          {children}
        </Text>
      ) : (
        children
      )}
    </HStack>
  );
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: space.lg, paddingVertical: space.md },
  label: { minWidth: 84 },
});
