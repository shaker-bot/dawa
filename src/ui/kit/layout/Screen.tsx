import { type Href, router, Stack, useCanGoBack, useNavigation, usePathname } from 'expo-router';
import { Children, isValidElement, type ReactNode, useEffect } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Reveal } from '../../motion';
import { useColors, useColumns, useWide } from '../../theme/scheme';
import { layout, space } from '../../theme/tokens';
import { Button } from '../forms/Button';
import { HStack } from '../primitives/Stack';
import { PageHeader } from './PageHeader';

/** Stack.Screen renders nothing, so it must not take a slot (and a gap) in the layout. */
function isConfigElement(child: ReactNode) {
  return isValidElement(child) && child.type === Stack.Screen;
}

/**
 * Names the browser tab after the page in front. Pages underneath stay mounted, and a tab still
 * counts as focused while a page is pushed over it, so a page only claims the title when every
 * navigator above it has it in focus. The pathname is read to check again after each navigation.
 */
function useDocumentTitle(title: string | undefined) {
  const navigation = useNavigation();
  const pathname = usePathname();
  useEffect(() => {
    if (Platform.OS !== 'web' || !title) return;
    for (let nav: typeof navigation | undefined = navigation; nav; nav = nav.getParent()) {
      if (!nav.isFocused()) return;
    }
    document.title = `${title} · Dawa`;
  }, [navigation, pathname, title]);
}

/** How a page under a tab is named and left. */
export interface ScreenNav {
  /** The page's name: the browser tab's title, and the navigation bar's title on phones. */
  title: string;
  /**
   * Pass false when the page draws its own header, such as a person's name beside their avatar. The
   * navigation bar then carries no title, so the name is not printed twice.
   */
  heading?: boolean;
  /** Where Back goes when there is nothing to go back to, such as after a reload or a shared link. */
  backHref: Href;
  /** The name of the page Back returns to, such as "People". */
  backLabel: string;
  /** An action for the whole page, such as Edit. */
  action?: ReactNode;
}

/**
 * A scrolling page. Direct children are revealed one after another on first mount, which gives every
 * screen the same calm entrance.
 *
 * Pass `title` for the tab screens, which have no navigation bar. Pass `nav` for the pages under
 * them: on phones it fills the navigation bar, and on wide screens, where the side rail stays in
 * place and there is no bar, it draws a Back link and the page's action above the content.
 *
 * `aside` is a narrower second column for supporting content. Pass it only when `useColumns()` says
 * there is room; otherwise place that content among the children.
 */
export function Screen({
  children,
  scroll = true,
  title,
  subtitle,
  headerRight,
  nav,
  aside,
}: {
  children: ReactNode;
  scroll?: boolean;
  title?: string;
  /** A line under the title, such as the date. */
  subtitle?: string;
  headerRight?: ReactNode;
  nav?: ScreenNav;
  aside?: ReactNode;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const wide = useWide();
  const columns = useColumns() && aside != null;
  const bar = nav && wide;
  const canGoBack = useCanGoBack();
  useDocumentTitle(nav?.title ?? title);
  let n = title || bar ? 1 : 0;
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
  const back = () => {
    if (!nav) return;
    if (router.canGoBack()) router.back();
    else router.replace(nav.backHref);
  };
  const backButton = nav ? (
    <Button
      title={nav.backLabel}
      kind="ghost"
      size="sm"
      icon="chevron-back"
      accessibilityLabel={`Back to ${nav.backLabel}`}
      onPress={back}
    />
  ) : null;
  const head =
    title || bar ? (
      <View style={[styles.head, wide && !columns ? styles.single : null]}>
        {title ? (
          <Reveal index={0} style={styles.header}>
            <PageHeader large title={title} subtitle={subtitle} action={headerRight} />
          </Reveal>
        ) : null}
        {nav && bar ? (
          <Reveal index={0} style={styles.slot}>
            <HStack gap="md" justify="between" style={styles.bar}>
              {backButton}
              {nav.action}
            </HStack>
            {nav.heading === false ? null : <PageHeader title={nav.title} />}
          </Reveal>
        ) : null}
      </View>
    ) : null;
  const inner = (
    <View
      style={[
        styles.content,
        wide && styles.contentWide,
        { paddingBottom: space.xxxl + insets.bottom },
        title ? { paddingTop: (wide ? space.xxl : space.xl) + insets.top } : null,
        bar ? { paddingTop: space.lg + insets.top } : null,
      ]}>
      {nav ? (
        <Stack.Screen
          options={{
            title: nav.title,
            headerTitle: nav.heading === false ? '' : nav.title,
            headerRight: nav.action ? () => nav.action : undefined,
            // Opened from a link or after a reload, there is nothing to go back to: offer the way up instead.
            headerLeft: canGoBack ? undefined : () => backButton,
          }}
        />
      ) : null}
      {head}
      {/* The children keep their place in the tree at every width, so turning a tablet never resets a form. */}
      <View style={columns ? styles.columns : null}>
        <View style={[styles.main, columns ? styles.mainInColumns : wide ? styles.single : null]}>{revealed}</View>
        {columns ? (
          <Reveal index={n} style={styles.aside}>
            {aside}
          </Reveal>
        ) : null}
      </View>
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
  // Every page on a wide screen starts at the same left edge, whether it has one column or two.
  contentWide: { maxWidth: layout.maxColumnsWidth, paddingHorizontal: space.xxl },
  single: { maxWidth: layout.maxContentWidth },
  head: { gap: space.lg },
  slot: { gap: space.lg },
  header: { marginBottom: space.sm },
  // The ghost Back button has its own padding: this lines its label up with the content's edge.
  bar: { marginLeft: -space.md, marginRight: -space.md },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: space.xxl },
  main: { gap: space.lg },
  mainInColumns: { flex: 1, minWidth: 0 },
  aside: { width: layout.asideWidth, gap: space.lg },
});
