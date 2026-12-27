import { useColorScheme, useWindowDimensions } from 'react-native';

import { useCare } from '@/store/care';

import { type Palette, palettes } from './palette';
import { layout } from './tokens';

/** The scheme in use: the Appearance setting, or the device's own setting when that is "System". */
export function useScheme(): 'light' | 'dark' {
  const system = useColorScheme();
  const appearance = useCare((s) => s.settings.appearance ?? 'system');
  if (appearance !== 'system') return appearance;
  return system === 'dark' ? 'dark' : 'light';
}

export function useColors(): Palette {
  return palettes[useScheme()];
}

/** True on tablets and desktop browsers, where the app shows a side rail and no bottom tabs. */
export function useWide(): boolean {
  return useWindowDimensions().width >= layout.wideBreakpoint;
}

/** True when a page has room to set a narrower column beside its main one. */
export function useColumns(): boolean {
  return useWindowDimensions().width >= layout.columnsBreakpoint;
}
