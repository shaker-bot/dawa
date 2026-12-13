import type { Strength } from '@/lib/drugs/interactions';

import { type Palette as BasePalette } from './palette';
import { useColors as useBaseColors } from './scheme';
import { strengthStyle as baseStrengthStyle, toneColors } from './status';
import { family as baseFamily, familyFor } from './typography';
import { layout } from './tokens';

export { palettes } from './palette';
export { useScheme } from './scheme';
export { chromeFontScaleCap, layout, motion, radius, size, space, type Space } from './tokens';
export { familyFor, type FontWeightName, type as typeScale, type TypeRole } from './typography';
export { doseStatus, type DoseStatusStyle, type StrengthStyle, type Tone, toneColors } from './status';

/*
 * Temporary aliases for screens that have not moved to the component kit yet. Removed once every
 * screen imports from src/ui/kit.
 */
export type Palette = BasePalette & { card: string; sunken: string; muted: string; ok: string; okSoft: string };

export function useColors(): Palette {
  const c = useBaseColors();
  return { ...c, card: c.surface, sunken: c.surfaceSunken, muted: c.textSecondary, ok: c.success, okSoft: c.successSoft };
}

export const family = {
  ...baseFamily,
  display: baseFamily.bold,
  displayItalic: baseFamily.medium,
  sans: baseFamily.regular,
  sansMedium: baseFamily.medium,
  sansSemiBold: baseFamily.semibold,
  sansBold: baseFamily.bold,
  mono: baseFamily.semibold,
} as const;

export const sansFor = familyFor;
export const font = { small: 15, body: 17, large: 18, title: 26, hero: 34 } as const;
export const maxContentWidth = layout.maxContentWidth;
export const wideBreakpoint = layout.wideBreakpoint;

export function strengthStyle(strength: Strength, c?: BasePalette) {
  const s = baseStrengthStyle(strength);
  if (!c) return { ...s, color: '', background: '' };
  const { fg, bg } = toneColors(s.tone, c);
  return { ...s, color: fg, background: bg };
}
