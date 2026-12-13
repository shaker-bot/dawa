import { ActivityIndicator, StyleSheet } from 'react-native';

import { useColors } from '../../theme/scheme';
import { space } from '../../theme/tokens';
import { HStack } from '../primitives/Stack';
import { Text } from '../primitives/Text';

export function Loading({ label }: { label: string }) {
  const c = useColors();
  return (
    <HStack gap="md" accessibilityLiveRegion="polite" style={styles.loading}>
      <ActivityIndicator color={c.primary} />
      <Text variant="body" tone="secondary">
        {label}
      </Text>
    </HStack>
  );
}

const styles = StyleSheet.create({
  loading: { paddingVertical: space.md },
});
