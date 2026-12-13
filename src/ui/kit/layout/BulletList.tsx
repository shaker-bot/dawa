import { StyleSheet, View } from 'react-native';

import { useColors } from '../../theme/scheme';
import { space } from '../../theme/tokens';
import { type as typeScale } from '../../theme/typography';
import { HStack, VStack } from '../primitives/Stack';
import { Text } from '../primitives/Text';

const DOT = 6;

/** A short list of sentences, each marked with a small dot. */
export function BulletList({ items }: { items: string[] }) {
  const c = useColors();
  return (
    <VStack gap="sm">
      {items.map((item) => (
        <HStack key={item} gap="sm" align="start">
          <View style={[styles.dot, { backgroundColor: c.primary }]} />
          <Text variant="body" grow>
            {item}
          </Text>
        </HStack>
      ))}
    </VStack>
  );
}

const styles = StyleSheet.create({
  // Centres the dot on the first line of body text.
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    marginTop: (typeScale.body.lineHeight - DOT) / 2,
    marginHorizontal: space.xxs,
  },
});
