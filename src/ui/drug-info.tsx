import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import type { Excerpt, Finding } from '@/lib/drugs/interactions';
import type { DrugProfile } from '@/lib/drugs/types';

import { Badge, Card, Disclosure, HStack, InlineButton, ListGroup, Notice, Text, TextLink, VStack } from './kit';
import { FadeIn } from './motion';
import { radius, space, strengthStyle, useColors } from './theme';

export function openLink(url: string) {
  WebBrowser.openBrowserAsync(url).catch(() => undefined);
}

/** A passage quoted from a label, with the matched words highlighted. */
export function HighlightedExcerpt({ excerpt }: { excerpt: Excerpt }) {
  const c = useColors();
  const before = excerpt.text.slice(0, excerpt.matchStart);
  const match = excerpt.text.slice(excerpt.matchStart, excerpt.matchEnd);
  const after = excerpt.text.slice(excerpt.matchEnd);
  return (
    <Card variant="flat" padding="md" gap="xs">
      <Text variant="caption">{excerpt.sectionTitle}</Text>
      <Text variant="bodySmall" tone="default" selectable>
        {before}
        <Text variant="bodySmall" tone="default" weight="bold" style={[styles.match, { backgroundColor: c.highlight }]}>
          {match}
        </Text>
        {after}
      </Text>
    </Card>
  );
}

const KIND_LABEL: Record<Finding['kind'], string> = {
  label: 'From the drug labels',
  'duplicate-ingredient': 'Same ingredient',
  'same-class': 'Same type of medicine',
  allergy: 'Allergy',
};

export function FindingCard({
  finding,
  startOpen = false,
  onExplain,
}: {
  finding: Finding;
  startOpen?: boolean;
  /** Opens the explanation pane for this finding. */
  onExplain?: () => void;
}) {
  const s = strengthStyle(finding.strength);
  const [open, setOpen] = useState(startOpen);
  const excerptCount = finding.evidence.reduce((n, e) => n + e.excerpts.length, 0);

  return (
    <Card>
      <HStack gap="sm" justify="between" wrap>
        <Badge label={s.label} tone={s.tone} />
        <Text variant="caption">{KIND_LABEL[finding.kind]}</Text>
      </HStack>
      <VStack gap="xs">
        <Text variant="heading">{finding.title}</Text>
        <Text variant="body">{finding.summary}</Text>
      </VStack>
      {onExplain || excerptCount > 0 ? (
        <HStack gap="xl" wrap style={styles.actions}>
          {onExplain ? <InlineButton icon="book-outline" label="Explain this" onPress={onExplain} /> : null}
          {excerptCount > 0 ? (
            <InlineButton
              expanded={open}
              label={open ? 'Hide what the labels say' : 'Show what the labels say'}
              onPress={() => setOpen((v) => !v)}
            />
          ) : null}
        </HStack>
      ) : null}
      {open
        ? finding.evidence.map((e) => (
            <FadeIn key={`${e.labelMedId}-${e.mentionedMedId}`} style={styles.evidence}>
              <Text variant="bodySmall">
                {e.labelTitle} label · <TextLink onPress={() => openLink(e.labelUrl)}>Full label on DailyMed</TextLink>
              </Text>
              {e.excerpts.map((ex) => (
                <HighlightedExcerpt key={`${ex.sectionTitle}-${ex.matchStart}-${ex.text.length}`} excerpt={ex} />
              ))}
              {e.excerpts.some((ex) => ex.matchKind === 'class' || ex.matchKind === 'mechanism') ? (
                <Text variant="bodySmall">
                  Matched by type of medicine, not by name. Check the passage applies to this medicine.
                </Text>
              ) : null}
            </FadeIn>
          ))
        : null}
    </Card>
  );
}

/** Side effects and warnings from a medicine's FDA label. */
export function SideEffects({ profile }: { profile: DrugProfile }) {
  const label = profile.label;
  if (!label) {
    return (
      <Notice tone="info" icon="information-circle-outline" title="No FDA label found">
        Supplements, compounded medicines and some older products have no label in openFDA. Ask a pharmacist about
        side effects.
      </Notice>
    );
  }
  return (
    <VStack gap="md">
      {label.boxedWarning ? (
        <Notice tone="danger" icon="warning-outline" title="Boxed warning">
          <Text variant="body" selectable>
            {label.boxedWarning}
          </Text>
        </Notice>
      ) : null}
      {label.commonSideEffects ? (
        <Card>
          <Text variant="heading">Most common side effects</Text>
          <Text variant="body" selectable>
            {label.commonSideEffects}
          </Text>
        </Card>
      ) : null}
      {label.sideEffectSections.length > 0 ? (
        <ListGroup>
          {label.sideEffectSections.map((s) => (
            <Disclosure key={s.key} title={s.title}>
              <Text variant="bodySmall" tone="default" selectable>
                {s.text}
              </Text>
            </Disclosure>
          ))}
        </ListGroup>
      ) : null}
      <Text variant="bodySmall">
        From the FDA label for {label.title}
        {label.manufacturer ? ` (${label.manufacturer})` : ''}
        {label.effectiveDate ? `, updated ${label.effectiveDate}` : ''}.{' '}
        <TextLink onPress={() => openLink(label.dailyMedUrl)}>Full label on DailyMed</TextLink>
      </Text>
    </VStack>
  );
}

export function Disclaimer() {
  return (
    <Text variant="bodySmall">
      Dawa checks FDA drug labels for mentions of each medicine, its type, and shared ingredients. It cannot catch every
      interaction, and wording levels describe the label text, not how serious an interaction is for this person. Always
      check with a pharmacist or doctor before starting, stopping or combining medicines.
    </Text>
  );
}

const styles = StyleSheet.create({
  match: { borderRadius: radius.xs },
  evidence: { gap: space.sm },
  // The inline buttons are touch-sized; this pulls the card's bottom edge back to the text.
  actions: { marginBottom: -space.sm },
});
