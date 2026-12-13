import type { ReactNode } from 'react';
import { type StyleProp, StyleSheet, Text as RNText, type TextStyle } from 'react-native';

import type { Palette } from '../../theme/palette';
import { useColors } from '../../theme/scheme';
import { chromeFontScaleCap } from '../../theme/tokens';
import { family, type FontWeightName, familyFor, type TypeRole, type as typeScale } from '../../theme/typography';

export type TextVariant = TypeRole;
export type TextTone =
  | 'default'
  | 'secondary'
  | 'tertiary'
  | 'primary'
  | 'onPrimary'
  | 'danger'
  | 'warning'
  | 'success';

const defaultTone: Partial<Record<TextVariant, TextTone>> = {
  bodySmall: 'secondary',
  caption: 'secondary',
  label: 'secondary',
};

export function toneColor(tone: TextTone, c: Palette): string {
  switch (tone) {
    case 'secondary':
      return c.textSecondary;
    case 'tertiary':
      return c.textTertiary;
    case 'primary':
      return c.primary;
    case 'onPrimary':
      return c.onPrimary;
    case 'danger':
      return c.danger;
    case 'warning':
      return c.warning;
    case 'success':
      return c.success;
    case 'default':
      return c.text;
  }
}

export interface TextProps {
  children: ReactNode;
  variant?: TextVariant;
  /** A colour role from the palette. Small variants default to `secondary`. */
  tone?: TextTone;
  /** An exact colour, for text that takes a person's or a status colour. Overrides `tone`. */
  color?: string;
  weight?: FontWeightName;
  align?: 'left' | 'center' | 'right';
  /** Take the remaining width in a row, wrapping instead of pushing siblings out. */
  grow?: boolean;
  /** Stops growing past the chrome cap with the system text size, for text in fixed-size controls. */
  capScale?: boolean;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
  selectable?: boolean;
  accessibilityRole?: 'header' | 'link' | 'text';
  accessibilityLabel?: string;
  onPress?: () => void;
}

export function Text({
  children,
  variant = 'body',
  tone,
  color,
  weight,
  align,
  grow,
  capScale,
  style,
  numberOfLines,
  selectable,
  accessibilityRole,
  accessibilityLabel,
  onPress,
}: TextProps) {
  const c = useColors();
  // Custom fonts carry their weight in the family name, so a fontWeight in `style` maps to the matching file.
  const flatWeight = StyleSheet.flatten(style)?.fontWeight;
  const fontFamily = weight ? family[weight] : flatWeight ? familyFor(flatWeight) : undefined;
  return (
    <RNText
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      maxFontSizeMultiplier={capScale ? chromeFontScaleCap : undefined}
      numberOfLines={numberOfLines}
      selectable={selectable}
      style={[
        typeScale[variant],
        { color: color ?? toneColor(tone ?? defaultTone[variant] ?? 'default', c) },
        align ? { textAlign: align } : null,
        grow ? styles.grow : null,
        style,
        fontFamily ? { fontFamily, fontWeight: 'normal' } : null,
      ]}>
      {children}
    </RNText>
  );
}

/** An inline link inside running text. */
export function TextLink({ children, onPress }: { children: ReactNode; onPress: () => void }) {
  const c = useColors();
  return (
    <RNText accessibilityRole="link" onPress={onPress} style={[styles.link, { color: c.primary }]}>
      {children}
    </RNText>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1, flexShrink: 1 },
  link: { fontFamily: family.semibold, textDecorationLine: 'underline' },
});
