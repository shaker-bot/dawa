import { Children, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { useWide } from '../../theme/scheme';
import { space } from '../../theme/tokens';

/**
 * The buttons that finish a form. On a phone each is the full width, easy to reach with a thumb. On
 * a wide screen they sit in a row at the start of the form at a sensible width, instead of
 * stretching across the page.
 */
export function FormActions({ children }: { children: ReactNode }) {
  const wide = useWide();
  if (!wide) return <View style={styles.stacked}>{children}</View>;
  return (
    <View style={styles.row}>
      {Children.map(children, (child) => (child == null || typeof child === 'boolean' ? null : <View style={styles.item}>{child}</View>))}
    </View>
  );
}

const styles = StyleSheet.create({
  stacked: { gap: space.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  item: { minWidth: 200 },
});
