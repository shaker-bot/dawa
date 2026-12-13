import type { ReactNode } from 'react';
import { type StyleProp, StyleSheet, View, type ViewProps, type ViewStyle } from 'react-native';

import { useColors } from '../../theme/scheme';
import { radius, type Space, space } from '../../theme/tokens';

export type CardVariant = 'elevated' | 'flat';

/**
 * A soft sheet on the page. `elevated` (the default) is white with a low shadow; `flat` is a tinted
 * panel for secondary content. Group related rows in one card rather than one card per item.
 */
export function Card({
  children,
  variant = 'elevated',
  padding = 'lg',
  gap = 'md',
  style,
  accessibilityLiveRegion,
}: {
  children: ReactNode;
  variant?: CardVariant;
  padding?: Space | 'none';
  gap?: Space | 0;
  style?: StyleProp<ViewStyle>;
  accessibilityLiveRegion?: ViewProps['accessibilityLiveRegion'];
}) {
  const c = useColors();
  return (
    <View
      accessibilityLiveRegion={accessibilityLiveRegion}
      style={[
        styles.card,
        variant === 'elevated'
          ? { backgroundColor: c.surface, borderColor: c.cardBorder, boxShadow: c.shadowCard }
          : { backgroundColor: c.surfaceSunken, borderColor: 'transparent' },
        { padding: padding === 'none' ? 0 : space[padding], gap: gap === 0 ? 0 : space[gap] },
        style,
      ]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: 1, overflow: 'hidden' },
});
