import { ActivityIndicator, type StyleProp, StyleSheet, type ViewStyle } from 'react-native';

import type { Palette } from '../../theme/palette';
import { useColors } from '../../theme/scheme';
import { radius, size, space } from '../../theme/tokens';
import { family } from '../../theme/typography';
import { Icon, type IconName } from '../primitives/Icon';
import { type PressState, PressableBase } from '../primitives/PressableBase';
import { Text } from '../primitives/Text';

export type ButtonKind = 'primary' | 'secondary' | 'tonal' | 'danger' | 'destructive' | 'ghost';
export type ButtonSize = 'md' | 'sm';
type Self = 'start' | 'center' | 'end' | 'stretch';

const selfMap: Record<Self, ViewStyle['alignSelf']> = {
  start: 'flex-start',
  center: 'center',
  end: 'flex-end',
  stretch: 'stretch',
};

function kindColors(kind: ButtonKind, c: Palette) {
  switch (kind) {
    case 'primary':
      return { bg: c.primary, hover: c.primaryPressed, fg: c.onPrimary, border: c.primary, hoverBorder: c.primaryPressed };
    case 'secondary':
      return { bg: c.surface, hover: c.surfaceSunken, fg: c.text, border: c.borderStrong, hoverBorder: c.borderStrong };
    case 'tonal':
      return { bg: c.primarySoft, hover: c.primarySoft, fg: c.onPrimarySoft, border: c.primarySoft, hoverBorder: c.primary };
    case 'danger':
      return { bg: c.dangerSoft, hover: c.dangerSoft, fg: c.danger, border: c.dangerSoft, hoverBorder: c.danger };
    case 'destructive':
      return { bg: c.danger, hover: c.dangerPressed, fg: c.onDanger, border: c.danger, hoverBorder: c.dangerPressed };
    case 'ghost':
      return { bg: 'transparent', hover: c.primarySoft, fg: c.primary, border: 'transparent', hoverBorder: 'transparent' };
  }
}

export interface ButtonProps {
  title: string;
  onPress: () => void;
  /**
   * `danger` is a soft red for an action that removes something; `destructive` is the solid red that
   * confirms it in a dialog.
   */
  kind?: ButtonKind;
  /** `md` (52pt) for main actions; `sm` (44pt) for secondary and inline actions. */
  size?: ButtonSize;
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  accessibilityLabel?: string;
  /** Share a row's width with siblings. */
  grow?: boolean;
  /** Align within a column, e.g. `start` so the button is only as wide as its label. */
  self?: Self;
  style?: StyleProp<ViewStyle>;
}

export function Button({
  title,
  onPress,
  kind = 'primary',
  size: buttonSize = 'md',
  icon,
  disabled,
  loading,
  accessibilityLabel,
  grow,
  self,
  style,
}: ButtonProps) {
  const c = useColors();
  const k = kindColors(kind, c);
  const off = disabled || loading;
  const small = buttonSize === 'sm';
  return (
    <PressableBase
      scaleTo={kind === 'ghost' ? 0.95 : 0.97}
      containerStyle={[grow && styles.grow, self ? { alignSelf: selfMap[self] } : null, style]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: off, busy: loading }}
      disabled={off}
      onPress={onPress}
      style={(state: PressState) => {
        const active = !off && (state.hovered || state.pressed);
        return [
          styles.button,
          small && styles.small,
          kind === 'ghost' && styles.ghost,
          {
            backgroundColor: active ? k.hover : k.bg,
            borderColor: active ? k.hoverBorder : k.border,
            opacity: disabled ? 0.45 : 1,
          },
        ];
      }}>
      {loading ? (
        <ActivityIndicator color={k.fg} />
      ) : (
        <>
          {icon ? <Icon name={icon} size={small ? 'sm' : 'md'} color={k.fg} /> : null}
          <Text capScale color={k.fg} style={[styles.label, small && styles.labelSmall]}>
            {title}
          </Text>
        </>
      )}
    </PressableBase>
  );
}

export function IconButton({
  icon,
  accessibilityLabel,
  onPress,
  kind = 'ghost',
  size: buttonSize = 'md',
  disabled,
}: {
  icon: IconName;
  accessibilityLabel: string;
  onPress: () => void;
  kind?: Exclude<ButtonKind, 'danger' | 'destructive'>;
  size?: ButtonSize;
  disabled?: boolean;
}) {
  const c = useColors();
  const k = kindColors(kind, c);
  const side = buttonSize === 'sm' ? size.touchSm : size.touch;
  return (
    <PressableBase
      scaleTo={0.92}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={(state: PressState) => [
        styles.iconButton,
        {
          width: side,
          height: side,
          backgroundColor: !disabled && (state.hovered || state.pressed) ? k.hover : k.bg,
          borderColor: k.border,
          opacity: disabled ? 0.45 : 1,
        },
      ]}>
      <Icon name={icon} size={buttonSize === 'sm' ? 'md' : 'lg'} color={k.fg} />
    </PressableBase>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  button: {
    minHeight: size.touch,
    borderRadius: radius.md,
    borderWidth: 1.5,
    paddingHorizontal: space.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  small: { minHeight: size.touchSm, paddingHorizontal: space.lg },
  ghost: { paddingHorizontal: space.md },
  label: { fontFamily: family.semibold, fontSize: 16.5, lineHeight: 22 },
  labelSmall: { fontSize: 15.5, lineHeight: 20 },
  iconButton: { borderRadius: radius.pill, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
});