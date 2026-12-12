import { useColorScheme } from 'react-native';

import type { Strength } from '@/lib/drugs/interactions';
import { useCare } from '@/store/care';

/**
 * Dawa's palette: warm paper and ink with a pine accent, chosen to read like a well-kept pharmacy
 * ledger rather than a generic app template. Status colours are earthy (marigold, brick, moss) so
 * warnings stand out without shouting.
 */
const light = {
  background: '#F2EFE7',
  card: '#FBFAF6',
  sunken: '#E9E5DA',
  text: '#1A1D1A',
  muted: '#62665E',
  border: '#DCD7CA',
  borderStrong: '#C6C0B0',
  primary: '#1E5B4B',
  primaryPressed: '#174A3D',
  onPrimary: '#F7F5EE',
  primarySoft: '#DCE7DF',
  accent: '#C98A1B',
  danger: '#A63D2A',
  dangerSoft: '#F4E0D7',
  warning: '#8D5B08',
  warningSoft: '#F3E5C6',
  ok: '#2F6B45',
  okSoft: '#DEEADB',
  info: '#4A5350',
  infoSoft: '#E6E2D8',
  highlight: '#F0D57F',
  /** Dims the page behind the explanation pane. */
  scrim: 'rgba(26, 29, 26, 0.32)',
};

const dark: typeof light = {
  background: '#121411',
  card: '#1A1D19',
  sunken: '#0D0F0C',
  text: '#ECE8DD',
  muted: '#A19E93',
  border: '#2C302A',
  borderStrong: '#3C4139',
  primary: '#8CC7AE',
  primaryPressed: '#79B49B',
  onPrimary: '#0F241C',
  primarySoft: '#1C3128',
  accent: '#E2A73F',
  danger: '#EE8A73',
  dangerSoft: '#3A1E17',
  warning: '#E7B357',
  warningSoft: '#33270F',
  ok: '#8CC79A',
  okSoft: '#17281B',
  info: '#BEBAAE',
  infoSoft: '#23261F',
  highlight: '#5C4A12',
  scrim: 'rgba(0, 0, 0, 0.55)',
};

export type Palette = typeof light;

/** The scheme in use: the Appearance setting, or the device's own setting when that is "System". */
export function useScheme(): 'light' | 'dark' {
  const system = useColorScheme();
  const appearance = useCare((s) => s.settings.appearance ?? 'system');
  if (appearance !== 'system') return appearance;
  return system === 'dark' ? 'dark' : 'light';
}

export function useColors(): Palette {
  return useScheme() === 'dark' ? dark : light;
}

/**
 * Font families, loaded in the root layout. Each weight is its own family because Android ignores
 * fontWeight on custom fonts. Newsreader (a text serif) sets titles; Instrument Sans is the reading
 * face; JetBrains Mono gives times and counts even, tabular figures.
 */
export const family = {
  display: 'Newsreader_500Medium',
  displayItalic: 'Newsreader_500Medium_Italic',
  sans: 'InstrumentSans_400Regular',
  sansMedium: 'InstrumentSans_500Medium',
  sansSemiBold: 'InstrumentSans_600SemiBold',
  sansBold: 'InstrumentSans_700Bold',
  mono: 'JetBrainsMono_500Medium',
} as const;

/** The sans family for a fontWeight, so `fontWeight: '600'` keeps working with custom fonts. */
export function sansFor(weight: string | number | undefined): string {
  const w = Number(weight === 'bold' ? 700 : weight === 'normal' || weight === undefined ? 400 : weight);
  if (w >= 700) return family.sansBold;
  if (w >= 600) return family.sansSemiBold;
  if (w >= 500) return family.sansMedium;
  return family.sans;
}

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;
/** Deliberately small radii: sheets and controls, not pillowy cards. */
export const radius = { xs: 4, sm: 6, md: 10, lg: 14, pill: 999 } as const;
export const font = { small: 13.5, body: 16, large: 17, title: 30, hero: 38 } as const;
/** Content width on tablets and desktop browsers. */
export const maxContentWidth = 720;
/** Window width from which the web app shows a side rail instead of bottom tabs. */
export const wideBreakpoint = 900;

/** Motion tokens. Short, eased-out movements; nothing loops or bounces for show. */
export const motion = {
  fast: 160,
  base: 260,
  slow: 420,
  /** Delay between items revealed in sequence. */
  stagger: 40,
  /** cubic-bezier(0.22, 1, 0.36, 1), an "out-quint". */
  ease: [0.22, 1, 0.36, 1] as const,
  spring: { damping: 20, stiffness: 320, mass: 0.6 },
  slide: { damping: 24, stiffness: 260, mass: 0.8 },
} as const;

export interface StrengthStyle {
  label: string;
  explanation: string;
  color: string;
  background: string;
}

/** How each wording strength is shown. These describe label wording, not clinical severity. */
export function strengthStyle(strength: Strength, c: Palette): StrengthStyle {
  switch (strength) {
    case 'avoid':
      return {
        label: 'Strong warning',
        explanation: 'The label says to avoid this, or that it is contraindicated or not recommended.',
        color: c.danger,
        background: c.dangerSoft,
      };
    case 'caution':
      return {
        label: 'Caution',
        explanation: 'The label describes an effect, a risk, or a need to monitor or adjust the dose.',
        color: c.warning,
        background: c.warningSoft,
      };
    case 'mentioned':
      return {
        label: 'Mentioned',
        explanation: 'The label mentions it without saying what to do.',
        color: c.info,
        background: c.infoSoft,
      };
    case 'no-effect':
      return {
        label: 'Studied: no significant effect',
        explanation: 'The label says this combination was studied and no meaningful effect was found.',
        color: c.ok,
        background: c.okSoft,
      };
  }
}
