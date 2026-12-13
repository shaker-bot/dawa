import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';
import { type LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

import { useDataSynced } from '@/store/auth';

import { HStack, Icon, IconTile, type IconName, type PressState, Text, VStack } from './kit';
import { layout, motion, radius, size, space, typeScale, useColors } from './theme';

export const TAB_ICONS: Record<string, [IconName, IconName]> = {
  index: ['today-outline', 'today'],
  people: ['people-outline', 'people'],
  settings: ['settings-outline', 'settings'],
};

const MARKER = { width: 64, height: 32 } as const;

/**
 * The tab bar: a bottom bar on phones and a side rail on wide screens. A single marker slides to the
 * selected tab instead of each tab snapping its own highlight on and off.
 */
export function TabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const c = useColors();
  const synced = useDataSynced();
  const reduced = useReducedMotion();
  const position = descriptors[state.routes[state.index].key].options.tabBarPosition ?? 'bottom';
  const rail = position === 'left';
  const [slot, setSlot] = useState(0);
  const offset = useSharedValue(0);
  const ready = slot > 0;

  useEffect(() => {
    if (!ready) return;
    const target = state.index * slot;
    offset.set(reduced ? target : withSpring(target, motion.slide));
  }, [state.index, slot, ready, reduced, offset]);

  const marker = useAnimatedStyle(() =>
    rail ? { transform: [{ translateY: offset.get() }] } : { transform: [{ translateX: offset.get() }] },
  );

  const measure = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSlot((rail ? height : width) / state.routes.length);
  };

  return (
    <View
      style={[
        rail ? styles.rail : styles.bar,
        rail
          ? { backgroundColor: c.background, borderColor: c.border, paddingTop: insets.top + space.xxl }
          : { backgroundColor: c.surface, borderColor: c.border, paddingBottom: Math.max(insets.bottom, space.sm) },
      ]}>
      {rail ? (
        <HStack gap="md" style={styles.brand}>
          <IconTile icon="medkit" tileSize={size.avatar.md} />
          <VStack>
            <Text variant="title">Dawa</Text>
            <Text variant="bodySmall">Medicines, kept in order</Text>
          </VStack>
        </HStack>
      ) : null}
      <View role="tablist" style={rail ? styles.railItems : styles.barItems} onLayout={measure}>
        {ready ? (
          <Animated.View
            pointerEvents="none"
            style={[
              rail ? { height: slot, left: 0, right: 0 } : { width: slot, top: 0, bottom: 0 },
              styles.markerWrap,
              marker,
            ]}>
            <View style={[rail ? styles.markerRail : styles.markerBar, { backgroundColor: c.primarySoft }]} />
          </Animated.View>
        ) : null}
        {state.routes.map((route, index) => {
          const focused = index === state.index;
          const { options } = descriptors[route.key];
          const title = typeof options.title === 'string' ? options.title : route.name;
          const [outline, solid] = TAB_ICONS[route.name] ?? ['ellipse-outline', 'ellipse'];
          return (
            <Pressable
              key={route.key}
              role="tab"
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={title}
              onPress={() => {
                const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!focused && !event.defaultPrevented) navigateToTab(route.key);
              }}
              onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
              style={(s: PressState) => [
                rail ? styles.railItem : styles.barItem,
                s.hovered && !focused ? styles.hovered : null,
              ]}>
              <Icon
                name={focused ? solid : outline}
                size={rail ? 'md' : 'lg'}
                color={focused ? c.onPrimarySoft : c.textSecondary}
              />
              <Text
                capScale
                variant={rail ? 'body' : 'caption'}
                weight={focused ? 'semibold' : 'medium'}
                color={focused ? (rail ? c.onPrimarySoft : c.text) : c.textSecondary}>
                {title}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {rail ? (
        <HStack gap="sm" style={styles.railFoot}>
          <Icon name={synced ? 'cloud-done-outline' : 'phone-portrait-outline'} size="sm" tone="tertiary" />
          <Text variant="caption" tone="tertiary">
            {synced ? 'Saved to your account' : 'Kept on this device'}
          </Text>
        </HStack>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { borderTopWidth: 1, paddingTop: space.xs + space.xxs, paddingHorizontal: space.sm },
  barItems: { flexDirection: 'row' },
  barItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.xxs, minHeight: size.touch + space.xs },
  markerWrap: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  // Sits behind the icon: lifted by the label's line height and the gap above it.
  markerBar: { ...MARKER, borderRadius: radius.pill, marginBottom: typeScale.caption.lineHeight + space.xxs },
  rail: {
    width: layout.railWidth,
    borderRightWidth: 1,
    paddingHorizontal: space.md,
    paddingBottom: space.xl,
    gap: space.xxl,
  },
  brand: { paddingHorizontal: space.sm },
  railItems: { gap: 0 },
  railItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: size.touch,
    paddingHorizontal: space.md,
  },
  hovered: { opacity: 0.75 },
  markerRail: { alignSelf: 'stretch', flex: 1, borderRadius: radius.md, marginVertical: space.xxs },
  railFoot: { marginTop: 'auto', paddingHorizontal: space.md },
});
