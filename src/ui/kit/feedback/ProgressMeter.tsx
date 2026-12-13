import { Platform, StyleSheet, View, type ViewStyle } from 'react-native';

import { motion, radius, size, space } from '../../theme/tokens';

const segmentTransition = (Platform.OS === 'web'
  ? { transitionProperty: 'background-color', transitionDuration: `${motion.slow}ms` }
  : {}) as ViewStyle;

/** A row of segments, one per item, each in its own colour, so progress reads at a glance. */
export function ProgressMeter({ segments }: { segments: string[] }) {
  return (
    <View style={styles.meter} accessible={false}>
      {segments.map((color, i) => (
        <View key={i} style={[styles.segment, { backgroundColor: color }, segmentTransition]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  meter: { flexDirection: 'row', gap: space.xs, height: size.meter },
  segment: { flex: 1, borderRadius: radius.pill },
});
