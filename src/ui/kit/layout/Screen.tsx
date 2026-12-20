import { Stack } from 'expo-router';
import { Children, isValidElement, type ReactNode } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Reveal } from '../../motion';
import { useColors } from '../../theme/scheme';
import { layout, space } from '../../theme/tokens';
import { PageHeader } from './PageHeader';

/** Stack.Screen renders nothing, so it must not take a slot (and a gap) in the layout. */
function isConfigElement(child: ReactNode) {
  return isValidElement(child) && child.type === Stack.Screen;
}

/**
 * A scrolling page. Direct children are revealed one after another on first mount, which gives every
 * screen the same calm entrance. Pass `title` for screens without a navigation header (the tabs).
 */
export function Screen({
  children,
  scroll = true,
  title,
  subtitle,
  headerRight,
}: {
  children: ReactNode;
  scroll?: boolean;
  title?: string;
  /** A line under the title, such as the date. */
  subtitle?: string;
  headerRight?: ReactNode;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const wide = width >= layout.wideBreakpoint;
  let n = title ? 1 : 0;
  const revealed = Children.map(children, (child) => {
    if (child == null || typeof child === 'boolean') return null;
    if (isConfigElement(child)) return child;
    // The gap keeps fragments (several siblings in one slot) spaced like the rest of the page.
    return (
      <Reveal index={n++} style={styles.slot}>
        {child}
      </Reveal>
    );
  });
  const inner = (
    <View
      style={[
        styles.content,
        wide && styles.contentWide,
        { paddingBottom: space.xxxl + insets.bottom },
        title ? { paddingTop: (wide ? space.xxl : space.xl) + insets.top } : null,
      ]}>
      {title ? (
        <Reveal index={0} style={styles.header}>
          <PageHeader large title={title} subtitle={subtitle} action={headerRight} />
        </Reveal>
      ) : null}
      {revealed}
    </View>
  );
  return (
    <View style={[styles.screen, { backgroundColor: c.background }]}>
      {scroll ? (
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {inner}
        </ScrollView>
      ) : (
        inner
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { flexGrow: 1 },
  content: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
    gap: space.lg,
  },
  contentWide: { paddingHorizontal: space.xl },
  slot: { gap: space.lg },
  header: { marginBottom: space.sm },
});
