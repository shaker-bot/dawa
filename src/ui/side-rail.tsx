import { type Href, router, usePathname } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDataSynced } from '@/store/auth';

import { focusRing, HStack, Icon, IconTile, type PressState, Text, VStack } from './kit';
import { TABS, tabForPath } from './tabs';
import { layout, motion, radius, size, space, useColors } from './theme';

/** The three sections' own paths. Anything else is a page opened from one of them. */
const ROOTS = new Set(['/', '/people', '/settings']);

/**
 * The navigation on wide screens: a rail down the left edge that stays in place on every page, so a
 * person's or a medicine's page is never a dead end. A single marker slides to the current section.
 */
export function SideRail() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const synced = useDataSynced();
  const reduced = useReducedMotion();
  const pathname = usePathname();
  const current = tabForPath(pathname);
  const index = Math.max(
    0,
    TABS.findIndex((t) => t.name === current),
  );
  const offset = useSharedValue(index * size.touch);

  useEffect(() => {
    const target = index * size.touch;
    offset.set(reduced ? target : withSpring(target, motion.slide));
  }, [index, reduced, offset]);

  const marker = useAnimatedStyle(() => ({ transform: [{ translateY: offset.get() }] }));

  const go = (href: Href) => {
    // From a page opened on top of a section, leave that page rather than stack the section on it.
    if (ROOTS.has(pathname)) router.navigate(href);
    else router.dismissTo(href);
  };

  return (
    <View
      role="navigation"
      aria-label="Sections"
      style={[styles.rail, { backgroundColor: c.background, borderColor: c.border, paddingTop: insets.top + space.xxl }]}>
      <HStack gap="md" style={styles.brand}>
        <IconTile icon="medkit" tileSize={size.avatar.md} />
        <VStack>
          <Text variant="title">Dawa</Text>
          <Text variant="bodySmall">Medicines, kept in order</Text>
        </VStack>
      </HStack>
      <View>
        <Animated.View pointerEvents="none" style={[styles.markerWrap, marker]}>
          <View style={[styles.marker, { backgroundColor: c.primarySoft }]} />
        </Animated.View>
        {TABS.map((tab) => {
          const focused = tab.name === current;
          const [outline, solid] = tab.icons;
          return (
            <Pressable
              key={tab.name}
              accessibilityRole="link"
              aria-current={focused ? 'page' : undefined}
              accessibilityLabel={tab.title}
              onPress={() => go(tab.href)}
              style={(s: PressState) => [styles.item, s.hovered && !focused ? styles.hovered : null, focusRing(s, c)]}>
              <Icon name={focused ? solid : outline} size="md" color={focused ? c.onPrimarySoft : c.textSecondary} />
              <Text
                capScale
                variant="body"
                weight={focused ? 'semibold' : 'medium'}
                color={focused ? c.onPrimarySoft : c.textSecondary}>
                {tab.title}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <HStack gap="sm" style={styles.foot}>
        <Icon name={synced ? 'cloud-done-outline' : 'phone-portrait-outline'} size="sm" tone="tertiary" />
        <Text variant="caption" tone="tertiary">
          {synced ? 'Saved to your account' : 'Kept on this device'}
        </Text>
      </HStack>
    </View>
  );
}

const styles = StyleSheet.create({
  rail: {
    width: layout.railWidth,
    borderRightWidth: 1,
    paddingHorizontal: space.md,
    paddingBottom: space.xl,
    gap: space.xxl,
  },
  brand: { paddingHorizontal: space.sm },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    height: size.touch,
    paddingHorizontal: space.md,
    borderRadius: radius.md,
  },
  hovered: { opacity: 0.75 },
  markerWrap: { position: 'absolute', left: 0, right: 0, height: size.touch },
  marker: { flex: 1, borderRadius: radius.md, marginVertical: space.xxs },
  foot: { marginTop: 'auto', paddingHorizontal: space.md },
});
