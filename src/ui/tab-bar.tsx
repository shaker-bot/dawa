import Ionicons from '@expo/vector-icons/Ionicons';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';
import { type LayoutChangeEvent, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

import { useDataSynced } from '@/store/auth';

import type { IconName } from './components';
import { family, motion, radius, space, useColors } from './theme';

export const TAB_ICONS: Record<string, [IconName, IconName]> = {
  index: ['today-outline', 'today'],
  people: ['people-outline', 'people'],
  settings: ['settings-outline', 'settings'],
};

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
        { backgroundColor: c.background, borderColor: c.border },
        rail ? { paddingTop: insets.top + space.xl } : { paddingBottom: Math.max(insets.bottom, space.sm) },
      ]}>
      {rail ? (
        <View style={styles.brand}>
          <Text style={[styles.wordmark, { color: c.text }]}>Dawa</Text>
          <Text style={[styles.tagline, { color: c.muted }]}>Medicines, kept in order</Text>
        </View>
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
          const color = focused ? c.primary : c.muted;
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
              style={(s) => [
                rail ? styles.railItem : styles.barItem,
                Platform.OS === 'web' && (s as { hovered?: boolean }).hovered && !focused ? { opacity: 0.75 } : null,
              ]}>
              <Ionicons name={focused ? solid : outline} size={rail ? 20 : 22} color={color} />
              <Text
                style={[
                  rail ? styles.railLabel : styles.barLabel,
                  { color: focused ? c.text : c.muted, fontFamily: focused ? family.sansSemiBold : family.sansMedium },
                ]}>
                {title}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {rail ? (
        <Text style={[styles.railFoot, { color: c.muted }]}>{synced ? 'Saved to your account' : 'Kept on this device'}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.xs, paddingHorizontal: space.sm },
  barItems: { flexDirection: 'row' },
  barItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, minHeight: 54 },
  barLabel: { fontSize: 11.5 },
  markerWrap: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  markerBar: { width: 64, height: 32, borderRadius: radius.pill, marginBottom: 18 },
  rail: {
    width: 232,
    borderRightWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: space.md,
    paddingBottom: space.xl,
    gap: space.xxl,
  },
  brand: { paddingHorizontal: space.md, gap: 2 },
  wordmark: { fontFamily: family.display, fontSize: 30, letterSpacing: -0.5 },
  tagline: { fontFamily: family.displayItalic, fontSize: 15 },
  railItems: { gap: 0 },
  railItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 44,
    paddingHorizontal: space.md,
  },
  railLabel: { fontSize: 15 },
  markerRail: { alignSelf: 'stretch', flex: 1, borderRadius: radius.sm },
  railFoot: { marginTop: 'auto', paddingHorizontal: space.md, fontFamily: family.mono, fontSize: 11, letterSpacing: 0.5 },
});
