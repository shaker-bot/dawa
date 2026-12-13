import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { space } from '../../theme/tokens';
import { Card } from '../layout/Card';
import type { IconName } from '../primitives/Icon';
import { VStack } from '../primitives/Stack';
import { Text } from '../primitives/Text';
import { IconTile } from './IconTile';

/** A first-run prompt: what goes here, why it helps, and one clear next step. */
export function EmptyState({ icon, title, body, action }: { icon: IconName; title: string; body: string; action?: ReactNode }) {
  return (
    <Card padding="xl" gap="lg">
      <IconTile icon={icon} tone="accent" />
      <VStack gap="sm">
        <Text variant="title">{title}</Text>
        <Text variant="body" tone="secondary" style={styles.body}>
          {body}
        </Text>
      </VStack>
      {action ? <View style={styles.action}>{action}</View> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  body: { maxWidth: 480 },
  action: { alignItems: 'flex-start', marginTop: space.xs },
});
