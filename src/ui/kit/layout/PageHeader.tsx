import type { ReactNode } from 'react';

import { HStack, VStack } from '../primitives/Stack';
import { Text } from '../primitives/Text';

/**
 * The top of a page: the title, then an optional line under it that says what the page holds (a
 * date, a count). `large` is for the tab screens; detail screens use the default size under their
 * navigation bar.
 */
export function PageHeader({
  title,
  subtitle,
  leading,
  action,
  large,
}: {
  title: string;
  subtitle?: string;
  leading?: ReactNode;
  action?: ReactNode;
  large?: boolean;
}) {
  return (
    <HStack gap="md" align="center">
      {leading}
      <VStack gap="xxs" grow>
        <Text variant={large ? 'display' : 'title'} accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? (
          <Text variant={large ? 'body' : 'bodySmall'} tone="secondary">
            {subtitle}
          </Text>
        ) : null}
      </VStack>
      {action}
    </HStack>
  );
}
