import { type ReactNode, useState } from 'react';
import { Platform, StyleSheet, TextInput, type TextInputProps, type TextStyle, View } from 'react-native';

import { useColors } from '../../theme/scheme';
import { radius, size, space } from '../../theme/tokens';
import { type as typeScale } from '../../theme/typography';
import { Icon } from '../primitives/Icon';
import { webTransition } from '../primitives/PressableBase';
import { HStack } from '../primitives/Stack';
import { Text } from '../primitives/Text';

export type TextFieldProps = TextInputProps & {
  label: string;
  hint?: string;
  error?: string;
  /** Share a row's width with siblings. */
  grow?: boolean;
  /** A control beside the input, such as an "Add" button, lined up with the input rather than the label. */
  accessory?: ReactNode;
};

/** A labelled text input with an optional hint, and an error that replaces the hint. */
export function TextField({ label, hint, error, grow, accessory, ...input }: TextFieldProps) {
  const c = useColors();
  const [focused, setFocused] = useState(false);
  const field = (
    <TextInput
      placeholderTextColor={c.textTertiary}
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
          backgroundColor: c.surface,
          borderColor: error ? c.danger : focused ? c.primary : c.borderStrong,
          boxShadow: focused ? `0px 0px 0px 3px ${error ? c.dangerSoft : c.primarySoft}` : undefined,
        },
        Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : null,
        webTransition as TextStyle,
        input.multiline && styles.multiline,
        accessory ? styles.grow : null,
        input.style,
      ]}
    />
  );
  return (
    <View style={[styles.field, grow && styles.grow]}>
      <Text variant="label" tone="default">
        {label}
      </Text>
      {accessory ? (
        <HStack gap="sm">
          {field}
          {accessory}
        </HStack>
      ) : (
        field
      )}
      {error ? (
        <HStack gap="xs" align="start">
          <Icon name="alert-circle" size="sm" tone="danger" style={styles.errorIcon} />
          <Text variant="bodySmall" tone="danger" grow>
            {error}
          </Text>
        </HStack>
      ) : hint ? (
        <Text variant="bodySmall">{hint}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: space.xs + space.xxs },
  // An input has a built-in minimum width in browsers, which would push an accessory out of a narrow card.
  grow: { flex: 1, minWidth: 0 },
  input: {
    borderWidth: 1.5,
    borderRadius: radius.md,
    paddingHorizontal: space.md + space.xxs,
    paddingVertical: space.md,
    fontSize: typeScale.body.fontSize,
    fontFamily: typeScale.body.fontFamily,
    minHeight: size.touch,
  },
  multiline: { minHeight: 104, textAlignVertical: 'top' },
  errorIcon: { marginTop: 2 },
});
