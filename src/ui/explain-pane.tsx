import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { css, cubicBezier, useReducedMotion } from 'react-native-reanimated';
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

import { Badge, Button, Loading, Notice, SectionTitle, T } from './components';
import { HighlightedExcerpt, openLink } from './drug-info';
import { FadeIn } from './motion';
import { family, motion, radius, space, strengthStyle, useColors, wideBreakpoint } from './theme';

/** What the pane is showing: one medicine, or one interaction finding. */
export type ExplainTarget = { kind: 'drug'; medId: string } | { kind: 'finding'; findingId: string };

const ease = cubicBezier(...motion.ease);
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

function LinkRow({ source }: { source: Source }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => openLink(source.url)}
      style={({ pressed }) => [styles.sourceRow, { borderColor: c.border, opacity: pressed ? 0.7 : 1 }]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: c.primary, fontFamily: family.sansSemiBold, fontSize: 15 }}>{source.title}</Text>
        <T variant="small">{source.publisher}</T>
      </View>
      <Ionicons name="open-outline" size={16} color={c.muted} />
    </Pressable>
  );
}

function ReadingSection({ section }: { section: ExplainSection }) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  const more = section.text.length > section.lead.length + 20;
  return (
    <View style={[styles.reading, { borderColor: c.border }]}>
      <View style={styles.readingHead}>
        <T variant="heading" style={{ flex: 1 }}>
          {section.title}
        </T>
        {section.forPatients ? <Badge label="For patients" color={c.primary} background={c.primarySoft} /> : null}
      </View>
      {open ? (
        <FadeIn>
          <T variant="body" selectable style={{ fontSize: 15 }}>
            {section.text}
          </T>
        </FadeIn>
      ) : (
        <T variant="body" selectable style={{ fontSize: 15 }}>
          {section.lead}
        </T>
      )}
      {more ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen((v) => !v)}
          style={styles.more}>
          <Text style={{ color: c.primary, fontFamily: family.sansSemiBold }}>
            {open ? 'Show less' : 'Read the full section'}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function Term({ term, note }: { term: string; note: string }) {
  return (
    <View style={{ gap: 2 }}>
      <T variant="body" style={{ fontWeight: '600' }}>
        {term}
      </T>
      <T variant="body" style={{ fontSize: 15 }}>
        {note}
      </T>
    </View>
  );
}

export function NotAdvice() {
  return (
    <T variant="small">
      Not medical advice. This explains what public FDA and NLM sources say, in general terms. It does not know this
      person&apos;s health, doses or other conditions. Ask a pharmacist or doctor before starting, stopping or combining
      medicines.
    </T>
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
  const c = useColors();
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
      <View style={{ gap: 4 }}>
        <T variant="label">About this medicine</T>
        <T variant="title">{shortName(med.name)}</T>
        {profile?.ingredients.length ? (
          <T variant="small">
            {`Active ingredient${profile.ingredients.length > 1 ? 's' : ''}: ${profile.ingredients.map((i) => i.name).join(', ')}`}
            {profile.brandNames.length ? ` · Brand: ${profile.brandNames.slice(0, 3).join(', ')}` : ''}
          </T>
        ) : null}
      </View>

      {types.length > 0 ? (
        <>
          <SectionTitle>Type of medicine</SectionTitle>
          <View style={{ gap: space.md }}>
            {types.map((t) => (
              <Term key={t.term} {...t} />
            ))}
          </View>
        </>
      ) : null}

      <SectionTitle>From the FDA label</SectionTitle>
      {!profile ? <Loading label="Loading drug information…" /> : null}
      {profile && !profile.label ? (
        <Notice tone="info" icon="information-circle-outline" title="No FDA label found">
          Supplements, compounded medicines and some older products have no label in openFDA. MedlinePlus below may
          still have a page about it.
        </Notice>
      ) : null}
      {loading ? <Loading label="Reading the full label…" /> : null}
      {error ? (
        <Notice tone="warning" icon="cloud-offline-outline" title="The full label did not load">
          <T variant="body">{error}</T>
          <View style={{ alignItems: 'flex-start' }}>
            <Button title="Try again" kind="ghost" compact onPress={retry} />
          </View>
        </Notice>
      ) : null}
      {details ? (
        <View>
          {details.sections.length === 0 ? <T variant="muted">This label has no plain sections to show.</T> : null}
          {details.sections.map((s) => (
            <ReadingSection key={s.key} section={s} />
          ))}
        </View>
      ) : null}

      {mine.length > 0 ? (
        <>
          <SectionTitle>Interactions explained</SectionTitle>
          <View>
            {mine.map((f) => {
              const s = strengthStyle(f.strength, c);
              const others = f.medIds.filter((id) => id !== med.id).map((id) => names[id] ?? '');
              return (
                <Pressable
                  key={f.id}
                  accessibilityRole="button"
                  onPress={() => go({ kind: 'finding', findingId: f.id })}
                  style={({ pressed }) => [styles.findingRow, { borderColor: c.border, opacity: pressed ? 0.7 : 1 }]}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Badge label={s.label} color={s.color} background={s.background} />
                    <T variant="body" style={{ fontWeight: '600' }}>
                      {others.length > 0 ? `With ${others.join(', ')}` : f.title}
                    </T>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={c.muted} />
                </Pressable>
              );
            })}
          </View>
        </>
      ) : null}

      {profile ? (
        <>
          <SectionTitle>Sources</SectionTitle>
          <View>
            {sourcesFor(profile).map((s) => (
              <LinkRow key={s.url} source={s} />
            ))}
          </View>
        </>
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
  const c = useColors();
  const s = strengthStyle(finding.strength, c);
  const x = useMemo(() => explainFinding(finding, names, profiles), [finding, names, profiles]);
  const sources = finding.evidence.map((e) => ({
    title: `FDA label: ${e.labelTitle}`,
    publisher: 'U.S. FDA via openFDA, on DailyMed',
    url: e.labelUrl,
  }));
  const uniqueSources = sources.filter((src, i) => sources.findIndex((o) => o.url === src.url) === i);

  return (
    <>
      <View style={{ gap: space.sm }}>
        <T variant="label">Interaction explained</T>
        <T variant="title">{finding.title}</T>
        <View style={{ alignItems: 'flex-start' }}>
          <Badge label={s.label} color={s.color} background={s.background} />
        </View>
      </View>

      <SectionTitle>What was found</SectionTitle>
      <T variant="body">{x.what}</T>

      {x.why.length > 0 ? (
        <>
          <SectionTitle>Why these were matched</SectionTitle>
          <View style={{ gap: space.sm }}>
            {x.why.map((line) => (
              <View key={line} style={styles.bullet}>
                <T variant="body" color={c.muted}>
                  –
                </T>
                <T variant="body" style={{ flex: 1, fontSize: 15 }}>
                  {line}
                </T>
              </View>
            ))}
          </View>
        </>
      ) : null}

      {x.background.length > 0 ? (
        <>
          <SectionTitle>Background</SectionTitle>
          <View style={{ gap: space.md }}>
            {x.background.map((b) => (
              <Term key={b.term} {...b} />
            ))}
          </View>
        </>
      ) : null}

      <SectionTitle>What this level means</SectionTitle>
      <T variant="body" style={{ fontSize: 15 }}>
        {x.level}
      </T>

      {finding.evidence.some((e) => e.excerpts.length > 0) ? (
        <>
          <SectionTitle>What the labels say</SectionTitle>
          <View style={{ gap: space.md }}>
            {finding.evidence.flatMap((e) =>
              e.excerpts.map((ex) => (
                <HighlightedExcerpt
                  key={`${e.labelMedId}-${ex.sectionTitle}-${ex.matchStart}`}
                  excerpt={{ ...ex, sectionTitle: `${e.labelTitle} · ${ex.sectionTitle}` }}
                />
              )),
            )}
          </View>
        </>
      ) : null}

      {x.questions.length > 0 ? (
        <>
          <SectionTitle>Questions to ask a pharmacist</SectionTitle>
          <View style={{ gap: space.sm }}>
            {x.questions.map((q) => (
              <View key={q} style={styles.bullet}>
                <T variant="body" color={c.muted}>
                  –
                </T>
                <T variant="body" style={{ flex: 1, fontSize: 15 }}>
                  {q}
                </T>
              </View>
            ))}
          </View>
        </>
      ) : null}

      <SectionTitle>Read about each medicine</SectionTitle>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {finding.medIds.map((id) => (
          <Button
            key={id}
            title={names[id] ?? 'Medicine'}
            kind="secondary"
            compact
            icon="book-outline"
            onPress={() => go({ kind: 'drug', medId: id })}
          />
        ))}
      </View>

      {uniqueSources.length > 0 ? (
        <>
          <SectionTitle>Sources</SectionTitle>
          <View>
            {uniqueSources.map((src) => (
              <LinkRow key={src.url} source={src} />
            ))}
          </View>
        </>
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
  const wide = width >= wideBreakpoint;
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
      <T variant="muted">This medicine was removed.</T>
    );
  } else if (current?.kind === 'finding') {
    const finding = findings.find((f) => f.id === current.findingId);
    body = finding ? (
      <FindingView finding={finding} names={names} profiles={profiles} go={go} />
    ) : (
      <T variant="muted">This interaction is no longer found.</T>
    );
  }

  const anim = (name: typeof slideIn) =>
    reduced ? {} : { animationName: name, animationDuration: motion.slow, animationTimingFunction: ease };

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
            { backgroundColor: c.background, borderColor: c.border },
            wide
              ? { width: Math.min(480, width - 48), borderLeftWidth: StyleSheet.hairlineWidth }
              : {
                  height: '90%',
                  borderTopLeftRadius: radius.lg,
                  borderTopRightRadius: radius.lg,
                  borderTopWidth: StyleSheet.hairlineWidth,
                },
            anim(wide ? slideIn : riseIn),
          ]}>
          <View style={[styles.bar, { borderColor: c.border, paddingTop: wide ? space.md + insets.top : space.md }]}>
            {stack.length > 1 ? (
              <Button title="Back" kind="ghost" compact icon="chevron-back" onPress={back} />
            ) : (
              <T variant="label">Explanation</T>
            )}
            <Button
              title="Close"
              kind="ghost"
              compact
              icon="close"
              onPress={onClose}
              accessibilityLabel="Close the explanation"
            />
          </View>
          <ScrollView
            key={stack.length}
            contentContainerStyle={[styles.content, { paddingBottom: space.xxl + insets.bottom }]}>
            <T variant="small">General information from public FDA and NLM sources. Not medical advice.</T>
            <FadeIn style={{ gap: space.lg }}>{body}</FadeIn>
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
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.lg,
    paddingBottom: space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    minHeight: 52,
  },
  content: { padding: space.xl, gap: space.lg },
  reading: { borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: space.md, gap: space.sm },
  readingHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  more: { minHeight: 32, justifyContent: 'center', alignSelf: 'flex-start' },
  sourceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  findingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  bullet: { flexDirection: 'row', gap: space.sm },
});
