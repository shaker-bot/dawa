import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import type { StyleProp, TextStyle } from 'react-native';

import { useColors } from '../../theme/scheme';
import { size as sizes } from '../../theme/tokens';
import { type TextTone, toneColor } from './Text';

export type IconName = ComponentProps<typeof Ionicons>['name'];
export type IconSize = keyof typeof sizes.icon;

export function Icon({
  name,
  size = 'md',
  tone = 'secondary',
  color,
  style,
}: {
  name: IconName;
  size?: IconSize | number;
  tone?: TextTone;
  color?: string;
  style?: StyleProp<TextStyle>;
}) {
  const c = useColors();
  return (
    <Ionicons
      name={name}
      size={typeof size === 'number' ? size : sizes.icon[size]}
      color={color ?? toneColor(tone, c)}
      style={style}
      accessible={false}
    />
  );
}
