import { Children, Fragment, isValidElement, type ReactNode, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useColors } from '../../theme/scheme';
import { size, space } from '../../theme/tokens';
import { Icon } from '../primitives/Icon';
import { type PressState, PressableBase, webTransformTransition } from '../primitives/PressableBase';
import { HStack, VStack } from '../primitives/Stack';
import { Text } from '../primitives/Text';
import { Card } from './Card';
import { Divider } from './Divider';

/** One card holding a list of items, with a divider between each. Empty children are skipped. */
export function ListGroup({ children }: { children: ReactNode }) {
  const items = Children.toArray(children).filter(isValidElement);
  return (
    <Card padding="none" gap={0}>
      {items.map((child, i) => (
        <Fragment key={child.key ?? i}>
          {i > 0 ? <Divider inset /> : null}
          {child}
        </Fragment>
      ))}
    </Card>
  );
}

export interface ListItemProps {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Usually an Avatar. Its slot is a fixed width so `children` line up with the text. */
  leading?: ReactNode;
  /** Shown at the end of the row, before the chevron, e.g. a badge. */
  trailing?: ReactNode;
  onPress?: () => void;
  /** Opens a page outside the app: shows an "open" icon and announces itself as a link. */
  external?: boolean;
  /** An action that removes something, such as Delete: the title is red and there is no chevron. */
  destructive?: boolean;
  /** Pass false for a row that acts in place (Export, Refresh) instead of opening a page. */
  chevron?: boolean;
  /**
   * A control at the end of the row, such as Undo. It sits beside the pressable part of the row, not
   * inside it, and replaces the chevron.
   */
  action?: ReactNode;
  disabled?: boolean;
  /** Tints the whole item, for something that needs attention (a late dose). */
  tone?: 'default' | 'danger';
  accessibilityLabel?: string;
  /** Extra content under the title row, such as actions. Not part of the pressable area. */
  children?: ReactNode;
}

/**
 * A row in a list: optional leading avatar, a title and subtitle, and a chevron when it opens
 * something. Rows are at least 60pt tall so they are easy to hit.
 */
export function ListItem({
  title,
  subtitle,
  leading,
  trailing,
  onPress,
  external,
  destructive,
  chevron: showChevron = true,
  action,
  disabled,
  tone = 'default',
  accessibilityLabel,
  children,
}: ListItemProps) {
  const c = useColors();
  const [hovered, setHovered] = useState(false);
  const label =
    accessibilityLabel ??
    (typeof title === 'string' ? [title, typeof subtitle === 'string' ? subtitle : undefined].filter(Boolean).join(', ') : undefined);

  const chevron =
    onPress && showChevron && !destructive && !action ? (
      <View style={[{ transform: [{ translateX: hovered && !external ? 3 : 0 }] }, webTransformTransition]}>
        <Icon name={external ? 'open-outline' : 'chevron-forward'} tone={hovered ? 'default' : 'tertiary'} />
      </View>
    ) : null;
  const end =
    trailing && chevron ? (
      <HStack gap="sm">
        {trailing}
        {chevron}
      </HStack>
    ) : (
      (trailing ?? chevron)
    );

  const content = (
    <>
      {leading ? <View style={styles.leading}>{leading}</View> : null}
      <VStack gap="xxs" grow>
        {typeof title === 'string' ? (
          <Text variant="subhead" tone={destructive ? 'danger' : external ? 'primary' : 'default'}>
            {title}
          </Text>
        ) : (
          title
        )}
        {typeof subtitle === 'string' ? <Text variant="bodySmall">{subtitle}</Text> : subtitle}
      </VStack>
      {end}
    </>
  );

  return (
    <View style={[tone === 'danger' ? { backgroundColor: c.dangerSoft } : null, disabled ? styles.disabled : null]}>
      <HStack>
        {onPress ? (
          <PressableBase
            scaleTo={1}
            containerStyle={styles.grow}
            accessibilityRole={external ? 'link' : 'button'}
            accessibilityLabel={label}
            accessibilityState={{ disabled }}
            disabled={disabled}
            onPress={onPress}
            onHoverIn={() => setHovered(true)}
            onHoverOut={() => setHovered(false)}
            style={(state: PressState) => [
              styles.row,
              action ? styles.rowBeforeAction : null,
              { backgroundColor: state.pressed ? c.surfaceSunken : state.hovered ? c.background : 'transparent' },
            ]}>
            {content}
          </PressableBase>
        ) : (
          <HStack gap="md" grow style={[styles.row, action ? styles.rowBeforeAction : null]}>
            {content}
          </HStack>
        )}
        {action ? <View style={styles.action}>{action}</View> : null}
      </HStack>
      {children ? <View style={[styles.children, leading ? styles.childrenIndented : null]}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1, minWidth: 0 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: size.row,
    paddingVertical: space.sm + space.xxs,
    paddingHorizontal: space.lg,
  },
  rowBeforeAction: { paddingRight: space.sm },
  action: { flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingRight: space.md },
  leading: { width: size.avatar.md, alignItems: 'center' },
  children: { paddingHorizontal: space.lg, paddingBottom: space.md },
  childrenIndented: { paddingLeft: space.lg + size.avatar.md + space.md },
  disabled: { opacity: 0.5 },
});
