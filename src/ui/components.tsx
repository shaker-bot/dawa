import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack } from 'expo-router';
import { Children, type ComponentProps, isValidElement, type ReactNode, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  type PressableStateCallbackType,
  ScrollView,
  type StyleProp,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  type TextStyle,
  View,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Reveal } from './motion';
import { family, font, maxContentWidth, motion, type Palette, radius, sansFor, space, useColors } from './theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

/** Pressable state on the web also carries hover and keyboard focus. */
type PressState = PressableStateCallbackType & { hovered?: boolean; focused?: boolean };

/** Colour changes ease on the web instead of snapping. Native ignores these keys. */
const webTransition = (Platform.OS === 'web'
  ? { transitionProperty: 'background-color, border-color, color, opacity', transitionDuration: `${motion.fast}ms` }
  : {}) as ViewStyle;

function focusRing(state: PressState, c: Palette): ViewStyle | null {
  return state.focused && Platform.OS === 'web'
    ? ({ outlineColor: c.primary, outlineStyle: 'solid', outlineWidth: 2, outlineOffset: 2 } as ViewStyle)
    : null;
}

/** A gentle press-down scale, skipped when the device asks to reduce motion. */
function usePressScale(to = 0.97) {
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
  eyebrow,
  headerRight,
}: {
  children: ReactNode;
  scroll?: boolean;
  title?: string;
  eyebrow?: string;
  headerRight?: ReactNode;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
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
        { paddingBottom: space.xxl + insets.bottom },
        title ? { paddingTop: space.xl + insets.top } : null,
      ]}>
      {title ? (
        <Reveal index={0} style={styles.pageHeader}>
          <View style={{ flex: 1, gap: 2 }}>
            {eyebrow ? <T variant="label">{eyebrow}</T> : null}
            <T variant="hero" accessibilityRole="header">
              {title}
            </T>
          </View>
          {headerRight}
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

/** A sheet of paper on the page: hairline edge, small radius, no shadow. */
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  return <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }, style]}>{children}</View>;
}

type TextVariant = 'hero' | 'title' | 'heading' | 'body' | 'muted' | 'small' | 'label' | 'mono';

export function T({
  children,
  variant = 'body',
  color,
  style,
  numberOfLines,
  selectable,
  accessibilityRole,
}: {
  children: ReactNode;
  variant?: TextVariant;
  color?: string;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
  selectable?: boolean;
  accessibilityRole?: 'header';
}) {
  const c = useColors();
  const base: Record<TextVariant, TextStyle> = {
    hero: { fontFamily: family.display, fontSize: font.hero, lineHeight: font.hero * 1.1, letterSpacing: -0.6, color: c.text },
    title: { fontFamily: family.display, fontSize: font.title, lineHeight: font.title * 1.15, letterSpacing: -0.4, color: c.text },
    heading: { fontFamily: family.sansSemiBold, fontSize: font.large, lineHeight: 22, color: c.text },
    body: { fontFamily: family.sans, fontSize: font.body, color: c.text, lineHeight: 23 },
    muted: { fontFamily: family.sans, fontSize: font.body, color: c.muted, lineHeight: 23 },
    small: { fontFamily: family.sans, fontSize: font.small, color: c.muted, lineHeight: 19 },
    label: { fontFamily: family.mono, fontSize: 11.5, color: c.muted, textTransform: 'uppercase', letterSpacing: 1 },
    mono: { fontFamily: family.mono, fontSize: 14, color: c.text, fontVariant: ['tabular-nums'] },
  };
  // Custom fonts carry their weight in the family name, so map fontWeight to the matching sans file.
  const flat = StyleSheet.flatten(style) ?? {};
  const usesSans = variant !== 'hero' && variant !== 'title' && variant !== 'label' && variant !== 'mono';
  const weight = usesSans && flat.fontWeight ? { fontFamily: sansFor(flat.fontWeight), fontWeight: 'normal' as const } : null;
  return (
    <Text
      accessibilityRole={accessibilityRole}
      style={[base[variant], color ? { color } : null, style, weight]}
      numberOfLines={numberOfLines}
      selectable={selectable}>
      {children}
    </Text>
  );
}

/** A small mono label followed by a hairline rule, like a heading in a ledger. */
export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  const c = useColors();
  return (
    <View style={styles.sectionTitle}>
      <T variant="label">{children}</T>
      <View style={[styles.rule, { backgroundColor: c.border }]} />
      {action}
    </View>
  );
}

type ButtonKind = 'primary' | 'secondary' | 'danger' | 'ghost';

export function Button({
  title,
  onPress,
  kind = 'primary',
  icon,
  disabled,
  loading,
  compact,
  accessibilityLabel,
  style,
}: {
  title: string;
  onPress: () => void;
  kind?: ButtonKind;
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  compact?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const press = usePressScale(kind === 'ghost' ? 0.95 : 0.97);
  const colors: Record<ButtonKind, { bg: string; hover: string; fg: string; border: string }> = {
    primary: { bg: c.primary, hover: c.primaryPressed, fg: c.onPrimary, border: c.primary },
    secondary: { bg: c.card, hover: c.sunken, fg: c.text, border: c.borderStrong },
    danger: { bg: c.card, hover: c.dangerSoft, fg: c.danger, border: c.borderStrong },
    ghost: { bg: 'transparent', hover: c.primarySoft, fg: c.primary, border: 'transparent' },
  };
  const k = colors[kind];
  const off = disabled || loading;
  return (
    <Animated.View style={[press.style, style]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? title}
        accessibilityState={{ disabled: off }}
        disabled={off}
        onPress={onPress}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        style={(state: PressState) => [
          styles.button,
          compact && styles.buttonCompact,
          kind === 'ghost' && styles.buttonGhost,
          {
            backgroundColor: !off && (state.hovered || state.pressed) ? k.hover : k.bg,
            borderColor: k.border,
            opacity: disabled ? 0.45 : 1,
          },
          webTransition,
          focusRing(state, c),
        ]}>
        {loading ? (
          <ActivityIndicator color={k.fg} />
        ) : (
          <>
            {icon ? <Ionicons name={icon} size={compact ? 16 : 18} color={k.fg} /> : null}
            <Text style={[styles.buttonText, compact && styles.buttonTextCompact, { color: k.fg }]}>{title}</Text>
          </>
        )}
      </Pressable>
    </Animated.View>
  );
}

export function Field({
  label,
  hint,
  error,
  ...input
}: TextInputProps & { label: string; hint?: string; error?: string }) {
  const c = useColors();
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <T variant="small" style={{ color: c.text, fontWeight: '600' }}>
        {label}
      </T>
      <TextInput
        placeholderTextColor={c.muted}
        accessibilityLabel={label}
        {...input}
        onFocus={(e) => {
          setFocused(true);
          input.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          input.onBlur?.(e);
        }}
        style={[
          styles.input,
          {
            color: c.text,
            backgroundColor: focused ? c.card : c.background,
            borderColor: error ? c.danger : focused ? c.primary : c.border,
          },
          Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : null,
          webTransition as TextStyle,
          input.multiline && { minHeight: 88, textAlignVertical: 'top' },
          input.style,
        ]}
      />
      {error ? (
        <T variant="small" color={c.danger}>
          {error}
        </T>
      ) : hint ? (
        <T variant="small">{hint}</T>
      ) : null}
    </View>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  icon,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
}) {
  const c = useColors();
  const press = usePressScale(0.95);
  const fg = selected ? c.onPrimary : c.text;
  return (
    <Animated.View style={press.style}>
      <Pressable
        accessibilityRole={onPress ? 'button' : 'text'}
        accessibilityState={{ selected }}
        onPress={onPress}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        disabled={!onPress}
        style={(state: PressState) => [
          styles.chip,
          {
            backgroundColor: selected ? c.primary : state.hovered ? c.sunken : c.card,
            borderColor: selected ? c.primary : c.borderStrong,
          },
          webTransition,
          focusRing(state, c),
        ]}>
        {icon ? <Ionicons name={icon} size={14} color={selected ? c.onPrimary : c.muted} /> : null}
        <Text style={{ color: fg, fontSize: font.small, fontFamily: family.sansMedium }}>{label}</Text>
      </Pressable>
    </Animated.View>
  );
}

/** A short status stamp in mono capitals. */
export function Badge({ label, color, background }: { label: string; color: string; background: string }) {
  return (
    <View style={[styles.badge, { backgroundColor: background }]}>
      <Text style={[styles.badgeText, { color }]}>{label}</Text>
    </View>
  );
}

export function Row({
  title,
  subtitle,
  onPress,
  left,
  right,
  accessibilityLabel,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  onPress?: () => void;
  left?: ReactNode;
  right?: ReactNode;
  accessibilityLabel?: string;
}) {
  const c = useColors();
  const [hovered, setHovered] = useState(false);
  const label =
    accessibilityLabel ??
    (typeof title === 'string' ? [title, typeof subtitle === 'string' ? subtitle : undefined].filter(Boolean).join(', ') : undefined);
  const content = (
    <>
      {left}
      <View style={{ flex: 1, gap: 2 }}>
        {typeof title === 'string' ? <T variant="heading">{title}</T> : title}
        {typeof subtitle === 'string' ? <T variant="small">{subtitle}</T> : subtitle}
      </View>
      {right ??
        (onPress ? (
          <View style={{ transform: [{ translateX: hovered ? 3 : 0 }], ...webTransitionTransform }}>
            <Ionicons name="chevron-forward" size={18} color={hovered ? c.text : c.muted} />
          </View>
        ) : null)}
    </>
  );
  if (!onPress) return <View style={styles.row}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={(state: PressState) => [
        styles.row,
        styles.rowPressable,
        { backgroundColor: state.pressed ? c.sunken : state.hovered ? c.background : 'transparent' },
        webTransition,
        focusRing(state, c),
      ]}>
      {content}
    </Pressable>
  );
}

const webTransitionTransform = (Platform.OS === 'web'
  ? { transitionProperty: 'transform', transitionDuration: `${motion.base}ms`, transitionTimingFunction: `cubic-bezier(${motion.ease.join(',')})` }
  : {}) as ViewStyle;

export function Divider() {
  const c = useColors();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.border }} />;
}

export function Dot({ color, size = 10 }: { color: string; size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />;
}

/** A person's initials on a tint of their colour, so people are told apart by more than a dot. */
export function Monogram({ name, color, size = 28 }: { name: string; color: string; size?: number }) {
  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('') || '?';
  return (
    <View
      accessible={false}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: `${color}26`,
        borderWidth: 1,
        borderColor: `${color}55`,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Text style={{ color, fontFamily: family.sansSemiBold, fontSize: size * 0.4 }}>{initials}</Text>
    </View>
  );
}

export function Notice({
  tone,
  icon,
  title,
  children,
}: {
  tone: 'danger' | 'warning' | 'info' | 'ok';
  icon?: IconName;
  title?: string;
  children?: ReactNode;
}) {
  const c = useColors();
  const tones = {
    danger: [c.danger, c.dangerSoft],
    warning: [c.warning, c.warningSoft],
    info: [c.info, c.infoSoft],
    ok: [c.ok, c.okSoft],
  } as const;
  const [fg, bg] = tones[tone];
  return (
    <View style={[styles.notice, { backgroundColor: bg }]}>
      {icon ? <Ionicons name={icon} size={20} color={fg} style={{ marginTop: 1 }} /> : null}
      <View style={{ flex: 1, gap: 4 }}>
        {title ? (
          <T variant="body" style={{ fontWeight: '600' }} color={fg}>
            {title}
          </T>
        ) : null}
        {typeof children === 'string' ? <T variant="body">{children}</T> : children}
      </View>
    </View>
  );
}

/** A first-run prompt: a dashed outline marks a space waiting to be filled, with one clear next step. */
export function EmptyState({ icon, title, body, action }: { icon: IconName; title: string; body: string; action?: ReactNode }) {
  const c = useColors();
  return (
    <View style={[styles.empty, { borderColor: c.borderStrong }]}>
      <Ionicons name={icon} size={22} color={c.primary} />
      <T variant="title" style={{ fontSize: 24, lineHeight: 28 }}>
        {title}
      </T>
      <T variant="muted" style={{ maxWidth: 460 }}>
        {body}
      </T>
      {action ? <View style={{ alignItems: 'flex-start', marginTop: space.xs }}>{action}</View> : null}
    </View>
  );
}

export function Loading({ label }: { label: string }) {
  const c = useColors();
  return (
    <View style={styles.loading} accessibilityLiveRegion="polite">
      <ActivityIndicator color={c.primary} />
      <T variant="muted">{label}</T>
    </View>
  );
}

/** A yes/no question that works on iOS, Android and the web. */
export function confirm(title: string, message: string, confirmLabel = 'OK', destructive = false): Promise<boolean> {
  if (Platform.OS === 'web') {
    return Promise.resolve(typeof window !== 'undefined' && window.confirm(`${title}\n\n${message}`));
  }
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: confirmLabel, style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
    ]);
  });
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { flexGrow: 1 },
  content: {
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
    gap: space.lg,
  },
  slot: { gap: space.lg },
  pageHeader: { flexDirection: 'row', alignItems: 'flex-end', gap: space.md, marginBottom: space.sm },
  card: {
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: space.lg,
    gap: space.md,
  },
  sectionTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    marginTop: space.md,
    minHeight: 32,
  },
  rule: { flex: 1, height: StyleSheet.hairlineWidth },
  button: {
    minHeight: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  buttonCompact: { minHeight: 40, paddingHorizontal: space.md },
  buttonGhost: { paddingHorizontal: space.sm },
  buttonText: { fontSize: 15.5, fontFamily: family.sansSemiBold },
  buttonTextCompact: { fontSize: 14.5 },
  field: { gap: 6 },
  input: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: 12,
    fontSize: font.body,
    fontFamily: family.sans,
    minHeight: 48,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: space.md,
    minHeight: 36,
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  badge: { borderRadius: radius.xs, paddingHorizontal: 7, paddingVertical: 3, alignSelf: 'flex-start' },
  badgeText: { fontFamily: family.mono, fontSize: 10.5, letterSpacing: 0.8, textTransform: 'uppercase' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56, paddingVertical: space.sm },
  rowPressable: { marginHorizontal: -space.sm, paddingHorizontal: space.sm, borderRadius: radius.sm },
  notice: { flexDirection: 'row', gap: space.md, padding: space.lg, borderRadius: radius.md },
  empty: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: radius.md,
    padding: space.xl,
    gap: space.sm,
  },
  loading: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
});
