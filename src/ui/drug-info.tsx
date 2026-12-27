import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Excerpt, Finding } from '@/lib/drugs/interactions';
import type { DrugProfile } from '@/lib/drugs/types';

import {
  Card,
  Clamp,
  Disclosure,
  HStack,
  Icon,
  InlineButton,
  ListGroup,
  Notice,
  Text,
  TextLink,
  VStack,
} from './kit';
import { FadeIn } from './motion';
import { radius, size, space, strengthStyle, toneColors, typeScale, useColors } from './theme';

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

/**
 * One interaction finding, as a row in a FindingList: an icon for its level, the pair of medicines,
 * what the labels say in a sentence, and the quoted passages on request.
 */
function FindingRow({
  finding,
  showLevel,
  startOpen,
  onExplain,
}: {
  finding: Finding;
  showLevel: boolean;
  startOpen: boolean;
  onExplain?: () => void;
}) {
  const c = useColors();
  const s = strengthStyle(finding.strength);
  const { fg } = toneColors(s.tone, c);
  const [open, setOpen] = useState(startOpen);
  const excerptCount = finding.evidence.reduce((n, e) => n + e.excerpts.length, 0);

  return (
    <View style={styles.finding} accessibilityLabel={showLevel ? undefined : `${s.label}: ${finding.title}`}>
      <VStack gap="xs">
        <HStack gap="sm" align="start">
          <Icon name={s.icon} size="md" color={fg} style={styles.findingIcon} />
          <Text variant="subhead" grow>
            {finding.title}
          </Text>
        </HStack>
        <Text variant="caption">
          {showLevel ? (
            <Text variant="caption" color={fg} weight="semibold">
              {s.label}
            </Text>
          ) : null}
          {showLevel ? ' · ' : ''}
          {KIND_LABEL[finding.kind]}
        </Text>
      </VStack>
      <Text variant="body">{finding.summary}</Text>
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
    </View>
  );
}

/**
 * Interaction findings as one sheet with a rule between each, rather than a card per finding. Pass
 * `showLevel={false}` where a heading above already names the level they share.
 */
export function FindingList({
  findings,
  showLevel = true,
  startOpen = false,
  onExplain,
}: {
  findings: Finding[];
  showLevel?: boolean;
  startOpen?: boolean;
  /** Opens the explanation pane for a finding. */
  onExplain?: (finding: Finding) => void;
}) {
  if (findings.length === 0) return null;
  return (
    <ListGroup>
      {findings.map((f) => (
        <FindingRow
          key={f.id}
          finding={f}
          showLevel={showLevel}
          startOpen={startOpen}
          onExplain={onExplain ? () => onExplain(f) : undefined}
        />
      ))}
    </ListGroup>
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
          <Clamp moreLabel="Read the whole warning">{label.boxedWarning}</Clamp>
        </Notice>
      ) : null}
      {label.commonSideEffects ? (
        <Card gap="xs">
          <Text variant="subhead">Most common side effects</Text>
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
  finding: { padding: space.lg, gap: space.sm },
  // Centres the icon on the first line of the title.
  findingIcon: { marginTop: (typeScale.subhead.lineHeight - size.icon.md) / 2 },
  evidence: { gap: space.sm },
  // The inline buttons are touch-sized; this pulls the row's bottom edge back to the text.
  actions: { marginBottom: -space.sm },
});
