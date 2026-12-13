import type { ReactNode } from 'react';
import { type StyleProp, View, type ViewProps, type ViewStyle } from 'react-native';

import { type Space, space } from '../../theme/tokens';

type Align = 'start' | 'center' | 'end' | 'stretch' | 'baseline';
type Justify = 'start' | 'center' | 'end' | 'between';

const alignMap: Record<Align, NonNullable<ViewStyle['alignItems']>> = {
  start: 'flex-start',
  center: 'center',
  end: 'flex-end',
  stretch: 'stretch',
  baseline: 'baseline',
};

const justifyMap: Record<Justify, ViewStyle['justifyContent']> = {
  start: 'flex-start',
  center: 'center',
  end: 'flex-end',
  between: 'space-between',
};

export type StackProps = Omit<ViewProps, 'style'> & {
  children?: ReactNode;
  direction?: 'row' | 'column';
  gap?: Space | 0;
  align?: Align;
  justify?: Justify;
  wrap?: boolean;
  /** Take the remaining space in the parent stack. */
  grow?: boolean;
  /** Align this stack itself within its parent, e.g. `start` to stop a button stretching. */
  self?: Align;
  style?: StyleProp<ViewStyle>;
};

/** A flex container with token gaps, so screens lay out without one-off style objects. */
export function Stack({ children, direction = 'column', gap = 0, align, justify, wrap, grow, self, style, ...rest }: StackProps) {
  return (
    <View
      {...rest}
      style={[
        {
          flexDirection: direction,
          gap: gap === 0 ? 0 : space[gap],
          alignItems: align ? alignMap[align] : undefined,
          justifyContent: justify ? justifyMap[justify] : undefined,
          flexWrap: wrap ? 'wrap' : undefined,
          alignSelf: self ? alignMap[self] : undefined,
        },
        grow ? { flex: 1, minWidth: 0 } : null,
        style,
      ]}>
      {children}
    </View>
  );
}

/** A row. Children are centred vertically unless `align` says otherwise. */
export function HStack({ align = 'center', ...props }: Omit<StackProps, 'direction'>) {
  return <Stack direction="row" align={align} {...props} />;
}

export function VStack(props: Omit<StackProps, 'direction'>) {
  return <Stack direction="column" {...props} />;
}
