import type { ReactNode } from 'react';

import { HStack, VStack } from '../primitives/Stack';
import { Text } from '../primitives/Text';

/**
 * The top of a page: a small eyebrow line, the title, and an optional subtitle. `large` is for the
 * tab screens; detail screens use the default size under their navigation bar.
 */
export function PageHeader({
  title,
  eyebrow,
  subtitle,
  leading,
  action,
  large,
}: {
  title: string;
  eyebrow?: string;
  subtitle?: string;
  leading?: ReactNode;
  action?: ReactNode;
  large?: boolean;
}) {
  return (
    <HStack gap="md" align={large ? 'end' : 'center'}>
      {leading}
      <VStack gap="xxs" grow>
        {eyebrow ? <Text variant="label">{eyebrow}</Text> : null}
        <Text variant={large ? 'display' : 'title'} accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? <Text variant="bodySmall">{subtitle}</Text> : null}
      </VStack>
      {action}
    </HStack>
  );
}
