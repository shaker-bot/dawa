import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';
import { type LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

import { Icon, type PressState, Text } from './kit';
import { TABS } from './tabs';
import { motion, radius, size, space, typeScale, useColors } from './theme';

const MARKER = { width: 64, height: 32 } as const;

/**
 * The bottom tab bar on phones. A single marker slides to the selected tab instead of each tab
 * snapping its own highlight on and off. Wide screens use the side rail (src/ui/side-rail.tsx).
 */
export function TabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const c = useColors();
  const reduced = useReducedMotion();
  const [slot, setSlot] = useState(0);
  const offset = useSharedValue(0);
  const ready = slot > 0;

  useEffect(() => {
    if (!ready) return;
    const target = state.index * slot;
    offset.set(reduced ? target : withSpring(target, motion.slide));
  }, [state.index, slot, ready, reduced, offset]);

  const marker = useAnimatedStyle(() => ({ transform: [{ translateX: offset.get() }] }));
  const measure = (e: LayoutChangeEvent) => setSlot(e.nativeEvent.layout.width / state.routes.length);

  return (
    <View
      style={[
        styles.bar,
        { backgroundColor: c.surface, borderColor: c.border, paddingBottom: Math.max(insets.bottom, space.sm) },
      ]}>
      <View role="tablist" style={styles.items} onLayout={measure}>
        {ready ? (
          <Animated.View pointerEvents="none" style={[{ width: slot }, styles.markerWrap, marker]}>
            <View style={[styles.marker, { backgroundColor: c.primarySoft }]} />
          </Animated.View>
        ) : null}
        {state.routes.map((route, index) => {
          const focused = index === state.index;
          const { options } = descriptors[route.key];
          const title = typeof options.title === 'string' ? options.title : route.name;
          const [outline, solid] = TABS.find((t) => t.name === route.name)?.icons ?? ['ellipse-outline', 'ellipse'];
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
              style={(s: PressState) => [styles.item, s.hovered && !focused ? styles.hovered : null]}>
              <Icon name={focused ? solid : outline} size="lg" color={focused ? c.onPrimarySoft : c.textSecondary} />
              <Text
                capScale
                variant="caption"
                weight={focused ? 'semibold' : 'medium'}
                color={focused ? c.text : c.textSecondary}>
                {title}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { borderTopWidth: 1, paddingTop: space.xs + space.xxs, paddingHorizontal: space.sm },
  items: { flexDirection: 'row' },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.xxs, minHeight: size.touch + space.xs },
  markerWrap: { position: 'absolute', top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  // Sits behind the icon: lifted by the label's line height and the gap above it.
  marker: { ...MARKER, borderRadius: radius.pill, marginBottom: typeScale.caption.lineHeight + space.xxs },
  hovered: { opacity: 0.75 },
});
