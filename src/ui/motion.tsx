import type { ReactNode } from 'react';
import { Platform, type StyleProp, StyleSheet, type ViewStyle } from 'react-native';
import Animated, { css, cubicBezier, Easing, LinearTransition, ReduceMotion, useReducedMotion } from 'react-native-reanimated';

import { motion } from './theme';

const easeOut = Easing.bezier(...motion.ease);
const easeCss = cubicBezier(...motion.ease);

/*
 * Entrances use Reanimated's CSS animations rather than its layout animations: they run once on
 * mount, on native and in browsers alike, and never take an element out of the page flow.
 */
const rise = css.keyframes({
  from: { opacity: 0, transform: [{ translateY: 10 }] },
  to: { opacity: 1, transform: [{ translateY: 0 }] },
});

const fade = css.keyframes({
  from: { opacity: 0 },
  to: { opacity: 1 },
});

/**
 * The layout transition used when items in a list grow, shrink or move. Native only: in browsers
 * Reanimated's layout transitions can leave siblings positioned at stale offsets.
 */
export const listLayout =
  Platform.OS === 'web' ? undefined : LinearTransition.duration(motion.base).easing(easeOut).reduceMotion(ReduceMotion.System);

/**
 * Reveals its children when they first mount: a fade and a lift of a few pixels. Pass `index` to
 * stagger siblings so a screen settles in top to bottom; the delay stops growing after a few items
 * so long pages never lag. Skipped when the device asks to reduce motion.
 */
export function Reveal({
  index = 0,
  children,
  style,
}: {
  index?: number;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const reduced = useReducedMotion();
  return (
    <Animated.View
      style={
        reduced
          ? style
          : {
              ...StyleSheet.flatten(style),
              animationName: rise,
              animationDuration: motion.slow,
              animationDelay: Math.min(index, 8) * motion.stagger,
              animationTimingFunction: easeCss,
              animationFillMode: 'backwards',
            }
      }>
      {children}
    </Animated.View>
  );
}

/**
 * Fades its children in when they mount. Give it a `key` that changes with the content (a dose's
 * state, an opened section) so each change eases in instead of snapping.
 */
export function FadeIn({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  return (
    <Animated.View
      style={
        reduced
          ? style
          : { ...StyleSheet.flatten(style), animationName: fade, animationDuration: motion.base, animationTimingFunction: easeCss }
      }>
      {children}
    </Animated.View>
  );
}
