import type { ReactNode } from 'react';
import {
  Platform,
  Pressable,
  type PressableProps,
  type PressableStateCallbackType,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

import type { Palette } from '../../theme/palette';
import { useColors } from '../../theme/scheme';
import { motion } from '../../theme/tokens';

/** Pressable state on the web also carries hover and keyboard focus. */
export type PressState = PressableStateCallbackType & { hovered?: boolean; focused?: boolean };

/** Colour changes ease on the web instead of snapping. Native ignores these keys. */
export const webTransition = (Platform.OS === 'web'
  ? { transitionProperty: 'background-color, border-color, color, opacity, box-shadow', transitionDuration: `${motion.fast}ms` }
  : {}) as ViewStyle;

export const webTransformTransition = (Platform.OS === 'web'
  ? {
      transitionProperty: 'transform',
      transitionDuration: `${motion.base}ms`,
      transitionTimingFunction: `cubic-bezier(${motion.ease.join(',')})`,
    }
  : {}) as ViewStyle;

export function focusRing(state: PressState, c: Palette): ViewStyle | null {
  return state.focused && Platform.OS === 'web'
    ? ({ outlineColor: c.primary, outlineStyle: 'solid', outlineWidth: 2, outlineOffset: 2 } as ViewStyle)
    : null;
}

/** A gentle press-down scale, skipped when the device asks to reduce motion. */
export function usePressScale(to = 0.97) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return {
    style,
    onPressIn: () => {
      if (!reduced) scale.set(withSpring(to, motion.spring));
    },
    onPressOut: () => {
      scale.set(withSpring(1, motion.spring));
    },
  };
}

export type PressableBaseProps = Omit<PressableProps, 'style' | 'children'> & {
  /** How far the control shrinks while pressed. 1 turns the effect off. */
  scaleTo?: number;
  /** Style for the outer wrapper that scales, e.g. `flex: 1` or `alignSelf`. */
  containerStyle?: StyleProp<ViewStyle>;
  style?: (state: PressState) => StyleProp<ViewStyle>;
  children: ReactNode | ((state: PressState) => ReactNode);
};

/**
 * The shared base for everything tappable: press-down scale, hover and pressed state, a keyboard
 * focus ring on the web, and eased colour changes.
 */
export function PressableBase({ scaleTo = 0.97, containerStyle, style, children, onPressIn, onPressOut, ...rest }: PressableBaseProps) {
  const c = useColors();
  const press = usePressScale(scaleTo);
  return (
    <Animated.View style={[scaleTo < 1 ? press.style : null, containerStyle]}>
      <Pressable
        {...rest}
        onPressIn={(e) => {
          press.onPressIn();
          onPressIn?.(e);
        }}
        onPressOut={(e) => {
          press.onPressOut();
          onPressOut?.(e);
        }}
        style={(state: PressState) => [style?.(state), webTransition, focusRing(state, c)]}>
        {children as PressableProps['children']}
      </Pressable>
    </Animated.View>
  );
}
