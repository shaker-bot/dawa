import { StyleSheet, View } from 'react-native';

import { useColors } from '../../theme/scheme';
import { type Tone, toneColors } from '../../theme/status';
import { radius, size } from '../../theme/tokens';
import { Icon, type IconName } from '../primitives/Icon';

/** An icon on a soft rounded square, to give a page or a prompt a friendly anchor. */
export function IconTile({ icon, tone = 'primary', tileSize = size.iconTile }: { icon: IconName; tone?: Tone; tileSize?: number }) {
  const c = useColors();
  const { fg, bg } = toneColors(tone, c);
  return (
    <View style={[styles.tile, { width: tileSize, height: tileSize, backgroundColor: bg }]}>
      <Icon name={icon} size={Math.round(tileSize * 0.5)} color={fg} />
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
});
