import { StyleSheet, View } from 'react-native';

import { useColors, useScheme } from '../../theme/scheme';
import { size as sizes } from '../../theme/tokens';
import { family } from '../../theme/typography';
import { Text } from '../primitives/Text';

export type AvatarSize = keyof typeof sizes.avatar;

function initialsOf(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('') || '?'
  );
}

/** A person's initials on a tint of their colour, so people are told apart by more than a dot. */
export function Avatar({ name, color, size = 'md' }: { name: string; color: string; size?: AvatarSize }) {
  const c = useColors();
  const dark = useScheme() === 'dark';
  const side = sizes.avatar[size];
  return (
    <View
      accessible={false}
      // Person colours are mid-tones: on the dark page the initials switch to light text on a stronger tint.
      style={[styles.avatar, { width: side, height: side, borderRadius: side / 2, backgroundColor: `${color}${dark ? '66' : '24'}` }]}>
      <Text capScale color={dark ? c.text : color} style={[styles.initials, { fontSize: side * 0.38, lineHeight: side * 0.5 }]}>
        {initialsOf(name)}
      </Text>
    </View>
  );
}

export function Dot({ color, size = 10 }: { color: string; size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />;
}

const styles = StyleSheet.create({
  avatar: { alignItems: 'center', justifyContent: 'center' },
  initials: { fontFamily: family.bold },
});
