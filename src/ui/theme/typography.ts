import type { TextStyle } from 'react-native';

/**
 * Figtree in four weights. Each weight is its own family because Android ignores fontWeight on
 * custom fonts. Loaded in the root layout (src/ui/fonts.ts).
 */
export const family = {
  regular: 'Figtree_400Regular',
  medium: 'Figtree_500Medium',
  semibold: 'Figtree_600SemiBold',
  bold: 'Figtree_700Bold',
  extrabold: 'Figtree_800ExtraBold',
} as const;

export type FontWeightName = 'regular' | 'medium' | 'semibold' | 'bold' | 'extrabold';

/** The family for a numeric or named fontWeight, so `fontWeight: '600'` keeps working with custom fonts. */
export function familyFor(weight: TextStyle['fontWeight'] | undefined): string {
  const w = Number(weight === 'bold' ? 700 : weight === 'normal' || weight === undefined ? 400 : weight);
  if (w >= 800) return family.extrabold;
  if (w >= 700) return family.bold;
  if (w >= 600) return family.semibold;
  if (w >= 500) return family.medium;
  return family.regular;
}

export type TypeRole = 'display' | 'title' | 'heading' | 'body' | 'bodySmall' | 'caption' | 'label' | 'numeric';

/**
 * The type scale. Body text is 17pt so medicine names and instructions read comfortably at arm's
 * length; everything still scales with the device's text size setting.
 */
export const type: Record<TypeRole, Required<Pick<TextStyle, 'fontSize' | 'lineHeight' | 'fontFamily'>> & TextStyle> = {
  display: { fontFamily: family.bold, fontSize: 34, lineHeight: 40, letterSpacing: -0.6 },
  title: { fontFamily: family.bold, fontSize: 26, lineHeight: 32, letterSpacing: -0.3 },
  heading: { fontFamily: family.semibold, fontSize: 18, lineHeight: 24 },
  body: { fontFamily: family.regular, fontSize: 17, lineHeight: 25 },
  bodySmall: { fontFamily: family.regular, fontSize: 15, lineHeight: 21 },
  caption: { fontFamily: family.medium, fontSize: 13.5, lineHeight: 18 },
  /** Section and field labels: sentence case, semibold, no shouting capitals. */
  label: { fontFamily: family.semibold, fontSize: 14.5, lineHeight: 19, letterSpacing: 0.1 },
  /** Times and counts, with even figures so columns line up. */
  numeric: { fontFamily: family.semibold, fontSize: 17, lineHeight: 22, fontVariant: ['tabular-nums'] },
};
