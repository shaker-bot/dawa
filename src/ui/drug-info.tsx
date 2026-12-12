import Ionicons from '@expo/vector-icons/Ionicons';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Excerpt, Finding } from '@/lib/drugs/interactions';
import type { DrugProfile, LabelSection } from '@/lib/drugs/types';

import { Badge, Card, Notice, T } from './components';
import { radius, space, strengthStyle, useColors } from './theme';

export function openLink(url: string) {
  WebBrowser.openBrowserAsync(url).catch(() => undefined);
}

function LinkText({ label, url }: { label: string; url: string }) {
  const c = useColors();
  return (
    <Text
      accessibilityRole="link"
      onPress={() => openLink(url)}
      style={{ color: c.primary, fontWeight: '600', textDecorationLine: 'underline' }}>
      {label}
    </Text>
  );
}

export function HighlightedExcerpt({ excerpt }: { excerpt: Excerpt }) {
  const c = useColors();
  const before = excerpt.text.slice(0, excerpt.matchStart);
  const match = excerpt.text.slice(excerpt.matchStart, excerpt.matchEnd);
  const after = excerpt.text.slice(excerpt.matchEnd);
  return (
    <View style={[styles.quote, { borderLeftColor: c.border }]}>
      <T variant="small">{excerpt.sectionTitle}</T>
      <Text style={{ color: c.text, fontSize: 15, lineHeight: 22 }} selectable>
        {before}
        <Text style={{ backgroundColor: c.highlight, fontWeight: '700' }}>{match}</Text>
        {after}
      </Text>
    </View>
  );
}

export function FindingCard({ finding, startOpen = false }: { finding: Finding; startOpen?: boolean }) {
  const c = useColors();
  const s = strengthStyle(finding.strength, c);
  const [open, setOpen] = useState(startOpen);
  const excerptCount = finding.evidence.reduce((n, e) => n + e.excerpts.length, 0);
  const kindLabel: Record<Finding['kind'], string> = {
    label: 'From the drug labels',
    'duplicate-ingredient': 'Same ingredient',
    'same-class': 'Same type of medicine',
    allergy: 'Allergy',
  };

  return (
    <Card style={{ borderLeftWidth: 4, borderLeftColor: s.color }}>
      <View style={styles.findingHeader}>
        <Badge label={s.label} color={s.color} background={s.background} />
        <T variant="small">{kindLabel[finding.kind]}</T>
      </View>
      <T variant="heading">{finding.title}</T>
      <T variant="body">{finding.summary}</T>
      {excerptCount > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen((v) => !v)}
          style={styles.toggle}>
          <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={c.primary} />
          <Text style={{ color: c.primary, fontWeight: '600' }}>
            {open ? 'Hide what the labels say' : 'Show what the labels say'}
          </Text>
        </Pressable>
      ) : null}
      {open
        ? finding.evidence.map((e) => (
            <View key={`${e.labelMedId}-${e.mentionedMedId}`} style={{ gap: space.sm }}>
              <T variant="small">
                {e.labelTitle} label · <LinkText label="Full label on DailyMed" url={e.labelUrl} />
              </T>
              {e.excerpts.map((ex) => (
                <HighlightedExcerpt key={`${ex.sectionTitle}-${ex.matchStart}-${ex.text.length}`} excerpt={ex} />
              ))}
              {e.excerpts.some((ex) => ex.matchKind === 'class' || ex.matchKind === 'mechanism') ? (
                <T variant="small">
                  Matched by type of medicine, not by name. Check the passage applies to this medicine.
                </T>
              ) : null}
            </View>
          ))
        : null}
    </Card>
  );
}

function Section({ section }: { section: LabelSection }) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  return (
    <View style={[styles.section, { borderColor: c.border }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((v) => !v)}
        style={styles.sectionHeader}>
        <T variant="body" style={{ fontWeight: '600', flex: 1 }}>
          {section.title}
        </T>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={c.muted} />
      </Pressable>
      {open ? (
        <T variant="body" selectable style={{ fontSize: 15 }}>
          {section.text}
        </T>
      ) : null}
    </View>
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
    <View style={{ gap: space.md }}>
      {label.boxedWarning ? (
        <Notice tone="danger" icon="warning-outline" title="Boxed warning">
          <T variant="body" selectable>
            {label.boxedWarning}
          </T>
        </Notice>
      ) : null}
      {label.commonSideEffects ? (
        <Card>
          <T variant="label">Most common side effects</T>
          <T variant="body" selectable>
            {label.commonSideEffects}
          </T>
        </Card>
      ) : null}
      <Card style={{ gap: 0, paddingVertical: space.sm }}>
        {label.sideEffectSections.map((s) => (
          <Section key={s.key} section={s} />
        ))}
      </Card>
      <T variant="small">
        From the FDA label for {label.title}
        {label.manufacturer ? ` (${label.manufacturer})` : ''}
        {label.effectiveDate ? `, updated ${label.effectiveDate}` : ''}. <LinkText label="Full label on DailyMed" url={label.dailyMedUrl} />
      </T>
    </View>
  );
}

export function Disclaimer() {
  return (
    <T variant="small">
      Dawa checks FDA drug labels for mentions of each medicine, its type, and shared ingredients. It cannot catch every
      interaction, and wording levels describe the label text, not how serious an interaction is for this person. Always
      check with a pharmacist or doctor before starting, stopping or combining medicines.
    </T>
  );
}

const styles = StyleSheet.create({
  quote: { borderLeftWidth: 3, paddingLeft: space.md, gap: 2 },
  findingHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36 },
  section: { borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: space.sm, gap: space.sm },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', minHeight: 40, gap: space.sm, borderRadius: radius.sm },
});
