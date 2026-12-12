import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, ReactNode } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { font, maxContentWidth, radius, space, useColors } from './theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export function Screen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const inner = <View style={[styles.content, { paddingBottom: space.xxl + insets.bottom }]}>{children}</View>;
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

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  return <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }, style]}>{children}</View>;
}

type TextVariant = 'hero' | 'title' | 'heading' | 'body' | 'muted' | 'small' | 'label';

export function T({
  children,
  variant = 'body',
  color,
  style,
  numberOfLines,
  selectable,
}: {
  children: ReactNode;
  variant?: TextVariant;
  color?: string;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
  selectable?: boolean;
}) {
  const c = useColors();
  const base: Record<TextVariant, TextStyle> = {
    hero: { fontSize: font.hero, fontWeight: '700', color: c.text },
    title: { fontSize: font.title, fontWeight: '700', color: c.text },
    heading: { fontSize: font.large, fontWeight: '600', color: c.text },
    body: { fontSize: font.body, color: c.text, lineHeight: 22 },
    muted: { fontSize: font.body, color: c.muted, lineHeight: 22 },
    small: { fontSize: font.small, color: c.muted, lineHeight: 18 },
    label: { fontSize: font.small, fontWeight: '600', color: c.muted, textTransform: 'uppercase', letterSpacing: 0.6 },
  };
  return (
    <Text
      style={[base[variant], color ? { color } : null, style]}
      numberOfLines={numberOfLines}
      selectable={selectable}>
      {children}
    </Text>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <View style={styles.sectionTitle}>
      <T variant="label">{children}</T>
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
  const colors: Record<ButtonKind, { bg: string; fg: string; border: string }> = {
    primary: { bg: c.primary, fg: c.onPrimary, border: c.primary },
    secondary: { bg: c.card, fg: c.text, border: c.border },
    danger: { bg: c.card, fg: c.danger, border: c.border },
    ghost: { bg: 'transparent', fg: c.primary, border: 'transparent' },
  };
  const k = colors[kind];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: disabled || loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        compact && styles.buttonCompact,
        { backgroundColor: k.bg, borderColor: k.border, opacity: disabled ? 0.5 : pressed ? 0.8 : 1 },
        kind === 'ghost' && styles.buttonGhost,
        style,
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
  );
}

export function Field({
  label,
  hint,
  error,
  ...input
}: TextInputProps & { label: string; hint?: string; error?: string }) {
  const c = useColors();
  return (
    <View style={styles.field}>
      <T variant="small" style={{ color: c.text, fontWeight: '600' }}>
        {label}
      </T>
      <TextInput
        placeholderTextColor={c.muted}
        accessibilityLabel={label}
        {...input}
        style={[
          styles.input,
          { color: c.text, backgroundColor: c.card, borderColor: error ? c.danger : c.border },
          input.multiline && { minHeight: 80, textAlignVertical: 'top' },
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
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={{ selected }}
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? c.primarySoft : c.card,
          borderColor: selected ? c.primary : c.border,
          opacity: pressed ? 0.8 : 1,
        },
      ]}>
      {icon ? <Ionicons name={icon} size={14} color={selected ? c.primary : c.muted} /> : null}
      <Text style={{ color: selected ? c.primary : c.text, fontSize: font.small, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}

export function Badge({ label, color, background }: { label: string; color: string; background: string }) {
  return (
    <View style={[styles.badge, { backgroundColor: background }]}>
      <Text style={{ color, fontSize: 12, fontWeight: '700' }}>{label}</Text>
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
      {right ?? (onPress ? <Ionicons name="chevron-forward" size={18} color={c.muted} /> : null)}
    </>
  );
  if (!onPress) return <View style={styles.row}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}>
      {content}
    </Pressable>
  );
}

export function Divider() {
  const c = useColors();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.border }} />;
}

export function Dot({ color, size = 10 }: { color: string; size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />;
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
          <T variant="body" style={{ fontWeight: '700' }} color={fg}>
            {title}
          </T>
        ) : null}
        {typeof children === 'string' ? <T variant="body">{children}</T> : children}
      </View>
    </View>
  );
}

export function EmptyState({ icon, title, body, action }: { icon: IconName; title: string; body: string; action?: ReactNode }) {
  const c = useColors();
  return (
    <Card style={{ alignItems: 'center', gap: space.md, paddingVertical: space.xxl }}>
      <View style={[styles.emptyIcon, { backgroundColor: c.primarySoft }]}>
        <Ionicons name={icon} size={28} color={c.primary} />
      </View>
      <T variant="heading" style={{ textAlign: 'center' }}>
        {title}
      </T>
      <T variant="muted" style={{ textAlign: 'center', maxWidth: 420 }}>
        {body}
      </T>
      {action}
    </Card>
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
    padding: space.lg,
    gap: space.lg,
  },
  card: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: space.lg,
    gap: space.md,
  },
  sectionTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: space.sm,
    minHeight: 28,
  },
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
  buttonGhost: { paddingHorizontal: space.xs },
  buttonText: { fontSize: font.body, fontWeight: '600' },
  buttonTextCompact: { fontSize: 15 },
  field: { gap: 6 },
  input: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: 12,
    fontSize: font.body,
    minHeight: 48,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: space.md,
    minHeight: 36,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  badge: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3, alignSelf: 'flex-start' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56, paddingVertical: space.sm },
  notice: { flexDirection: 'row', gap: space.md, padding: space.lg, borderRadius: radius.lg },
  emptyIcon: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  loading: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
});
