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

export type TypeRole = 'display' | 'title' | 'heading' | 'subhead' | 'body' | 'bodySmall' | 'caption' | 'label' | 'numeric';

/**
 * The type scale: few sizes, clear steps. Body text is 17pt so medicine names and instructions read
 * comfortably at arm's length, and nothing drops below 14pt. Everything still scales with the
 * device's text size setting. Large sizes are tracked in slightly, small ones are left at 0.
 *
 * Each level is a visible step from the next: a page `display`, a `title` for the one thing a page
 * or card is about, a `heading` over each section, and a `subhead` for the name of a row or card.
 */
export const type: Record<TypeRole, Required<Pick<TextStyle, 'fontSize' | 'lineHeight' | 'fontFamily'>> & TextStyle> = {
  display: { fontFamily: family.extrabold, fontSize: 34, lineHeight: 40, letterSpacing: -0.8 },
  title: { fontFamily: family.bold, fontSize: 26, lineHeight: 32, letterSpacing: -0.4 },
  heading: { fontFamily: family.bold, fontSize: 20, lineHeight: 26, letterSpacing: -0.2 },
  subhead: { fontFamily: family.semibold, fontSize: 17, lineHeight: 23 },
  body: { fontFamily: family.regular, fontSize: 17, lineHeight: 25 },
  bodySmall: { fontFamily: family.regular, fontSize: 15, lineHeight: 21 },
  caption: { fontFamily: family.medium, fontSize: 14, lineHeight: 19 },
  /** Field labels: sentence case and semibold, at reading size next to their fields. */
  label: { fontFamily: family.semibold, fontSize: 15, lineHeight: 20 },
  /** Times and counts, with even figures so columns line up. */
  numeric: { fontFamily: family.semibold, fontSize: 15, lineHeight: 20, fontVariant: ['tabular-nums'] },
};
