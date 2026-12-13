import { Platform, Switch } from 'react-native';

import { useColors } from '../../theme/scheme';
import { HStack, VStack } from '../primitives/Stack';
import { Text } from '../primitives/Text';

/** A setting that is on or off: a title, a short description and a switch. */
export function ToggleRow({
  title,
  description,
  value,
  onValueChange,
  disabled,
}: {
  title: string;
  description?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  const c = useColors();
  return (
    <HStack gap="md">
      <VStack gap="xxs" grow>
        <Text variant="body" weight="semibold">
          {title}
        </Text>
        {description ? <Text variant="bodySmall">{description}</Text> : null}
      </VStack>
      <Switch
        accessibilityLabel={title}
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        trackColor={{ true: c.primary, false: c.borderStrong }}
        thumbColor={Platform.OS === 'android' ? c.surface : undefined}
        {...(Platform.OS === 'web' ? { activeThumbColor: c.surface } : null)}
      />
    </HStack>
  );
}
