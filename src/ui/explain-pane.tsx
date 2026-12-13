import { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { css, type CSSAnimationProperties, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { mechanismWording, shortClassName } from '@/lib/drugs/classes';
import {
  classNote,
  type ExplainSection,
  explainFinding,
  fetchLabelDetails,
  type LabelDetails,
  mechanismNote,
  type Source,
  sourcesFor,
} from '@/lib/drugs/explain';
import type { Finding } from '@/lib/drugs/interactions';
import type { DrugProfile } from '@/lib/drugs/types';
import type { Medication } from '@/lib/model';
import { shortName } from '@/lib/schedule';
import { useDrugCache } from '@/store/drugs';

import { HighlightedExcerpt, openLink } from './drug-info';
import {
  Badge,
  BulletList,
  Button,
  HStack,
  InlineButton,
  ListGroup,
  ListItem,
  Loading,
  Notice,
  PageHeader,
  Section,
  Text,
  VStack,
} from './kit';
import { easeCss, FadeIn } from './motion';
import { COMBINATION_STUDY_PROMPTS, DRUG_STUDY_PROMPTS, StudiesAsk } from './studies-ask';
import { layout, motion, radius, size, space, strengthStyle, useColors } from './theme';

/** What the pane is showing: one medicine, or one interaction finding. */
export type ExplainTarget = { kind: 'drug'; medId: string } | { kind: 'finding'; findingId: string };

const slideIn = css.keyframes({
  from: { opacity: 0, transform: [{ translateX: 28 }] },
  to: { opacity: 1, transform: [{ translateX: 0 }] },
});
const riseIn = css.keyframes({
  from: { opacity: 0, transform: [{ translateY: 32 }] },
  to: { opacity: 1, transform: [{ translateY: 0 }] },
});
const fadeIn = css.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } });

/* Full label text, fetched when the pane opens. Kept in memory only, so storage is unchanged. */
const detailCache = new Map<string, Promise<LabelDetails | null>>();

function useLabelDetails(profile: DrugProfile | undefined) {
  const label = profile?.label;
  const [state, setState] = useState<{ setId?: string; details?: LabelDetails | null; error?: string }>({});
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!label?.setId) return;
    let cancelled = false;
    let promise = detailCache.get(label.setId);
    if (!promise || attempt > 0) {
      promise = fetchLabelDetails(label.setId, label.kind);
      detailCache.set(label.setId, promise);
      promise.catch(() => detailCache.delete(label.setId));
    }
    promise.then(
      (details) => !cancelled && setState({ setId: label.setId, details }),
      (err: unknown) =>
        !cancelled && setState({ setId: label.setId, error: err instanceof Error ? err.message : String(err) }),
    );
    return () => {
      cancelled = true;
    };
  }, [label?.setId, label?.kind, attempt]);
  const current = state.setId === label?.setId ? state : {};
  return {
    details: current.details,
    error: current.error,
    loading: Boolean(label?.setId) && current.details === undefined && !current.error,
    retry: () => setAttempt((n) => n + 1),
  };
}

/* Small pieces --------------------------------------------------------------------------------- */

function SourceList({ sources }: { sources: Source[] }) {
  return (
    <ListGroup>
      {sources.map((s) => (
        <ListItem key={s.url} external title={s.title} subtitle={s.publisher} onPress={() => openLink(s.url)} />
      ))}
    </ListGroup>
  );
}

function ReadingSection({ section }: { section: ExplainSection }) {
  const [open, setOpen] = useState(false);
  const more = section.text.length > section.lead.length + 20;
  return (
    <VStack gap="sm" style={styles.reading}>
      <HStack gap="sm">
        <Text variant="heading" grow>
          {section.title}
        </Text>
        {section.forPatients ? <Badge label="For patients" tone="primary" /> : null}
      </HStack>
      {open ? (
        <FadeIn>
          <Text variant="bodySmall" tone="default" selectable>
            {section.text}
          </Text>
        </FadeIn>
      ) : (
        <Text variant="bodySmall" tone="default" selectable>
          {section.lead}
        </Text>
      )}
      {more ? (
        <InlineButton expanded={open} label={open ? 'Show less' : 'Read the full section'} onPress={() => setOpen((v) => !v)} />
      ) : null}
    </VStack>
  );
}

function Terms({ items }: { items: { term: string; note: string }[] }) {
  return (
    <VStack gap="md">
      {items.map(({ term, note }) => (
        <VStack key={term} gap="xxs">
          <Text variant="body" weight="semibold">
            {term}
          </Text>
          <Text variant="bodySmall" tone="default">
            {note}
          </Text>
        </VStack>
      ))}
    </VStack>
  );
}

export function NotAdvice() {
  return (
    <Text variant="bodySmall">
      Not medical advice. This explains what public FDA and NLM sources say, in general terms. It does not know this
      person&apos;s health, doses or other conditions. Ask a pharmacist or doctor before starting, stopping or combining
      medicines.
    </Text>
  );
}

/* Views ---------------------------------------------------------------------------------------- */

function DrugView({
  med,
  profile,
  findings,
  names,
  go,
}: {
  med: Medication;
  profile: DrugProfile | undefined;
  findings: Finding[];
  names: Record<string, string>;
  go: (t: ExplainTarget) => void;
}) {
  const { details, loading, error, retry } = useLabelDetails(profile);
  const mine = findings.filter((f) => f.medIds.includes(med.id));
  const types = useMemo(() => {
    const out: { term: string; note: string }[] = [];
    const seen = new Set<string>();
    for (const cls of profile?.classes ?? []) {
      const short = shortClassName(cls);
      if (seen.has(short)) continue;
      seen.add(short);
      out.push({
        term: short === cls ? cls : `${short} (${cls})`,
        note: classNote(cls) ?? 'An FDA pharmacologic class.',
      });
    }
    for (const mech of profile?.mechanisms ?? []) {
      const short = mechanismWording(mech)?.short;
      const note = short ? mechanismNote(short) : undefined;
      if (short && note && !seen.has(short)) {
        seen.add(short);
        out.push({ term: short, note });
      }
    }
    return out;
  }, [profile]);

  return (
    <>
      <PageHeader
        eyebrow="About this medicine"
        title={shortName(med.name)}
        subtitle={
          profile?.ingredients.length
            ? `Active ingredient${profile.ingredients.length > 1 ? 's' : ''}: ${profile.ingredients.map((i) => i.name).join(', ')}${
                profile.brandNames.length ? ` · Brand: ${profile.brandNames.slice(0, 3).join(', ')}` : ''
              }`
            : undefined
        }
      />

      {types.length > 0 ? (
        <Section title="Type of medicine">
          <Terms items={types} />
        </Section>
      ) : null}

      <Section title="From the FDA label">
        {!profile ? <Loading label="Loading drug information…" /> : null}
        {profile && !profile.label ? (
          <Notice tone="info" icon="information-circle-outline" title="No FDA label found">
            Supplements, compounded medicines and some older products have no label in openFDA. MedlinePlus below may
            still have a page about it.
          </Notice>
        ) : null}
        {loading ? <Loading label="Reading the full label…" /> : null}
        {error ? (
          <Notice
            tone="warning"
            icon="cloud-offline-outline"
            title="The full label did not load"
            action={<Button title="Try again" kind="ghost" size="sm" onPress={retry} />}>
            <Text variant="body">{error}</Text>
          </Notice>
        ) : null}
        {details ? (
          details.sections.length === 0 ? (
            <Text variant="body" tone="secondary">
              This label has no plain sections to show.
            </Text>
          ) : (
            <ListGroup>
              {details.sections.map((s) => (
                <ReadingSection key={s.key} section={s} />
              ))}
            </ListGroup>
          )
        ) : null}
      </Section>

      <StudiesAsk
        drug={shortName(med.name)}
        ingredients={(profile?.ingredients ?? []).map((ingredient) => ingredient.name)}
        classes={profile?.classes ?? []}
        prompts={DRUG_STUDY_PROMPTS}
      />

      {mine.length > 0 ? (
        <Section title="Interactions explained">
          <ListGroup>
            {mine.map((f) => {
              const s = strengthStyle(f.strength);
              const others = f.medIds.filter((id) => id !== med.id).map((id) => names[id] ?? '');
              return (
                <ListItem
                  key={f.id}
                  title={
                    <VStack gap="xs">
                      <Badge label={s.label} tone={s.tone} />
                      <Text variant="body" weight="semibold">
                        {others.length > 0 ? `With ${others.join(', ')}` : f.title}
                      </Text>
                    </VStack>
                  }
                  accessibilityLabel={`${s.label}: ${others.length > 0 ? `with ${others.join(', ')}` : f.title}`}
                  onPress={() => go({ kind: 'finding', findingId: f.id })}
                />
              );
            })}
          </ListGroup>
        </Section>
      ) : null}

      {profile ? (
        <Section title="Sources">
          <SourceList sources={sourcesFor(profile)} />
        </Section>
      ) : null}
    </>
  );
}

function FindingView({
  finding,
  names,
  profiles,
  go,
}: {
  finding: Finding;
  names: Record<string, string>;
  profiles: Record<string, DrugProfile | undefined>;
  go: (t: ExplainTarget) => void;
}) {
  const s = strengthStyle(finding.strength);
  const x = useMemo(() => explainFinding(finding, names, profiles), [finding, names, profiles]);
  const sources = finding.evidence.map((e) => ({
    title: `FDA label: ${e.labelTitle}`,
    publisher: 'U.S. FDA via openFDA, on DailyMed',
    url: e.labelUrl,
  }));
  const uniqueSources = sources.filter((src, i) => sources.findIndex((o) => o.url === src.url) === i);

  return (
    <>
      <VStack gap="sm">
        <PageHeader eyebrow="Interaction explained" title={finding.title} />
        <Badge label={s.label} tone={s.tone} />
      </VStack>

      <Section title="What was found">
        <Text variant="body">{x.what}</Text>
      </Section>

      {x.why.length > 0 ? (
        <Section title="Why these were matched">
          <BulletList items={x.why} />
        </Section>
      ) : null}

      {x.background.length > 0 ? (
        <Section title="Background">
          <Terms items={x.background} />
        </Section>
      ) : null}

      <Section title="What this level means">
        <Text variant="body">{x.level}</Text>
      </Section>

      {finding.evidence.some((e) => e.excerpts.length > 0) ? (
        <Section title="What the labels say">
          {finding.evidence.flatMap((e) =>
            e.excerpts.map((ex) => (
              <HighlightedExcerpt
                key={`${e.labelMedId}-${ex.sectionTitle}-${ex.matchStart}`}
                excerpt={{ ...ex, sectionTitle: `${e.labelTitle} · ${ex.sectionTitle}` }}
              />
            )),
          )}
        </Section>
      ) : null}

      {x.questions.length > 0 ? (
        <Section title="Questions to ask a pharmacist">
          <BulletList items={x.questions} />
        </Section>
      ) : null}

      <StudiesAsk
        drug={finding.medIds.map((id) => names[id] ?? 'a medicine').join(' and ')}
        ingredients={[
          ...new Set(finding.medIds.flatMap((id) => profiles[id]?.ingredients.map((ingredient) => ingredient.name) ?? [])),
        ]}
        classes={[...new Set(finding.medIds.flatMap((id) => profiles[id]?.classes ?? []))].slice(0, 6)}
        prompts={COMBINATION_STUDY_PROMPTS}
      />

      <Section title="Read about each medicine">
        <HStack gap="sm" wrap>
          {finding.medIds.map((id) => (
            <Button
              key={id}
              title={names[id] ?? 'Medicine'}
              kind="tonal"
              size="sm"
              icon="book-outline"
              onPress={() => go({ kind: 'drug', medId: id })}
            />
          ))}
        </HStack>
      </Section>

      {uniqueSources.length > 0 ? (
        <Section title="Sources">
          <SourceList sources={uniqueSources} />
        </Section>
      ) : null}
    </>
  );
}

/* The pane ------------------------------------------------------------------------------------- */

/**
 * A reading pane that slides in over the current screen: from the right on wide screens, from the
 * bottom on phones. It explains one medicine or one interaction in more depth, and can step from
 * one to the other with a back button.
 */
export function ExplainPane({
  target,
  onClose,
  meds,
  findings,
}: {
  target: ExplainTarget | null;
  onClose: () => void;
  /** The person's medicines, for names and profiles. */
  meds: Medication[];
  findings: Finding[];
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const reduced = useReducedMotion();
  const wide = width >= layout.wideBreakpoint;
  // Views opened from inside the pane, on top of `target`. They belong to the target they were opened from.
  const [nav, setNav] = useState<{ root: ExplainTarget | null; opened: ExplainTarget[] }>({ root: null, opened: [] });
  const opened = nav.root === target ? nav.opened : [];
  const stack = target ? [target, ...opened] : [];
  const profilesByKey = useDrugCache((s) => s.profiles);

  const names = useMemo(() => Object.fromEntries(meds.map((m) => [m.id, shortName(m.name)])), [meds]);
  const profiles = useMemo(
    () => Object.fromEntries(meds.map((m) => [m.id, profilesByKey[m.profileKey]])),
    [meds, profilesByKey],
  );

  const current = stack[stack.length - 1];
  const go = (t: ExplainTarget) => setNav({ root: target, opened: [...opened, t] });
  const back = () => setNav({ root: target, opened: opened.slice(0, -1) });

  let body = null;
  if (current?.kind === 'drug') {
    const med = meds.find((m) => m.id === current.medId);
    body = med ? (
      <DrugView med={med} profile={profiles[med.id]} findings={findings} names={names} go={go} />
    ) : (
      <Text variant="body" tone="secondary">
        This medicine was removed.
      </Text>
    );
  } else if (current?.kind === 'finding') {
    const finding = findings.find((f) => f.id === current.findingId);
    body = finding ? (
      <FindingView finding={finding} names={names} profiles={profiles} go={go} />
    ) : (
      <Text variant="body" tone="secondary">
        This interaction is no longer found.
      </Text>
    );
  }

  const anim = (name: typeof slideIn): CSSAnimationProperties | null =>
    reduced ? null : { animationName: name, animationDuration: motion.slow, animationTimingFunction: easeCss };

  return (
    <Modal visible={target !== null} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <View style={[StyleSheet.absoluteFill, wide ? styles.hostWide : styles.hostNarrow]}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.scrim }, anim(fadeIn)]}>
          <Pressable accessibilityLabel="Close the explanation" style={StyleSheet.absoluteFill} onPress={onClose} />
        </Animated.View>
        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.panel,
            { backgroundColor: c.background, boxShadow: c.shadowRaised },
            wide ? [styles.panelWide, { width: Math.min(layout.paneWidth, width - space.xxxl) }] : styles.panelNarrow,
            anim(wide ? slideIn : riseIn),
          ]}>
          {wide ? null : <View style={[styles.grabber, { backgroundColor: c.borderStrong }]} />}
          <HStack
            gap="sm"
            justify="between"
            style={[styles.bar, { borderColor: c.border, paddingTop: wide ? space.md + insets.top : space.xs }]}>
            {stack.length > 1 ? (
              <Button title="Back" kind="ghost" size="sm" icon="chevron-back" onPress={back} />
            ) : (
              <Text variant="label">Explanation</Text>
            )}
            <Button title="Close" kind="ghost" size="sm" icon="close" onPress={onClose} accessibilityLabel="Close the explanation" />
          </HStack>
          <ScrollView
            key={stack.length}
            contentContainerStyle={[styles.content, { paddingBottom: space.xxl + insets.bottom }]}>
            <Notice tone="info" icon="information-circle-outline">
              General information from public FDA and NLM sources. Not medical advice.
            </Notice>
            <FadeIn style={styles.body}>{body}</FadeIn>
            <NotAdvice />
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  hostWide: { flexDirection: 'row', justifyContent: 'flex-end' },
  hostNarrow: { justifyContent: 'flex-end' },
  panel: { overflow: 'hidden', maxWidth: '100%' },
  panelWide: { borderTopLeftRadius: radius.xl, borderBottomLeftRadius: radius.xl },
  panelNarrow: { height: '90%', borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: radius.pill, marginTop: space.sm },
  bar: {
    paddingHorizontal: space.lg,
    paddingBottom: space.sm,
    borderBottomWidth: 1,
    minHeight: size.touch + space.sm,
  },
  content: { padding: space.xl, gap: space.xl },
  body: { gap: space.xl },
  reading: { padding: space.lg },
});
