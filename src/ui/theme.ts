import { useColorScheme } from 'react-native';

import type { Strength } from '@/lib/drugs/interactions';
import { useCare } from '@/store/care';

const light = {
  background: '#F5F6F8',
  card: '#FFFFFF',
  text: '#151A22',
  muted: '#5A6372',
  border: '#E2E5EA',
  primary: '#0B6E69',
  primaryPressed: '#095955',
  onPrimary: '#FFFFFF',
  primarySoft: '#E3F2F0',
  danger: '#B42318',
  dangerSoft: '#FDECEA',
  warning: '#A15C07',
  warningSoft: '#FEF3E2',
  ok: '#1E7B4F',
  okSoft: '#E8F5EE',
  info: '#3F4A5A',
  infoSoft: '#EEF1F5',
  highlight: '#FFE58F',
};

const dark: typeof light = {
  background: '#0E1116',
  card: '#171B22',
  text: '#E9ECF1',
  muted: '#9AA3B2',
  border: '#2A303A',
  primary: '#3FB5AC',
  primaryPressed: '#35A097',
  onPrimary: '#06201E',
  primarySoft: '#123432',
  danger: '#F97066',
  dangerSoft: '#3A1714',
  warning: '#F5B544',
  warningSoft: '#362710',
  ok: '#5BC48A',
  okSoft: '#12291D',
  info: '#B7C0CD',
  infoSoft: '#1E242D',
  highlight: '#6B5800',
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

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;
export const font = { small: 13, body: 16, large: 18, title: 24, hero: 30 } as const;
/** Content width on tablets and desktop browsers. */
export const maxContentWidth = 720;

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
