import { useState } from 'react';

import { InlineButton } from '../forms/InlineButton';
import { VStack } from '../primitives/Stack';
import { Text, type TextVariant } from '../primitives/Text';

/** Roughly how many characters fit on one line of a phone, to tell whether text needs clamping. */
const CHARS_PER_LINE = 40;

/**
 * Long reference text, cut to a few lines with a button to read the rest. Use it for passages
 * quoted from a label, so one long warning does not push everything else off the screen.
 */
export function Clamp({
  children,
  lines = 5,
  variant = 'body',
  moreLabel = 'Read more',
  lessLabel = 'Show less',
}: {
  children: string;
  lines?: number;
  variant?: TextVariant;
  moreLabel?: string;
  lessLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const long = children.length > (lines + 2) * CHARS_PER_LINE;
  return (
    <VStack gap="xxs">
      <Text variant={variant} tone="default" selectable numberOfLines={long && !open ? lines : undefined}>
        {children}
      </Text>
      {long ? <InlineButton expanded={open} label={open ? lessLabel : moreLabel} onPress={() => setOpen((v) => !v)} /> : null}
    </VStack>
  );
}
