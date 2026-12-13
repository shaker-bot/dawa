import { StyleSheet, View } from 'react-native';

import { useColors } from '../../theme/scheme';
import { space } from '../../theme/tokens';

/** A thin rule. `inset` keeps it inside the horizontal padding of a list group. */
export function Divider({ inset = false }: { inset?: boolean }) {
  const c = useColors();
  return <View style={[styles.rule, inset && styles.inset, { backgroundColor: c.border }]} />;
}

const styles = StyleSheet.create({
  rule: { height: 1 },
  inset: { marginHorizontal: space.lg },
});
