import { useColorScheme } from 'react-native';

import { useCare } from '@/store/care';

import { type Palette, palettes } from './palette';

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
