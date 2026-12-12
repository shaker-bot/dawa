import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { Platform, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import { useNow } from '@/hooks/use-now';
import type { DoseLog, Medication, Person } from '@/lib/model';
import {
  asNeededStatus,
  dateKey,
  daysOfSupply,
  type DoseSlot,
  formatClock,
  formatDateLong,
  formatTime,
  logsBySlot,
  needsRefill,
  shortName,
  slotsForDay,
  slotState,
  type SlotState,
} from '@/lib/schedule';
import { useCare } from '@/store/care';
import { useSafetyCheck } from '@/store/drugs';
import { Badge, Button, Card, Divider, EmptyState, Monogram, Notice, Row, Screen, SectionTitle, T } from '@/ui/components';
import { FadeIn, listLayout } from '@/ui/motion';
import { motion, type Palette, radius, space, useColors } from '@/ui/theme';

function stateStyle(state: SlotState, c: Palette, time: string) {
  return {
    given: { label: 'Given', color: c.ok, background: c.okSoft, bar: c.primary },
    skipped: { label: 'Skipped', color: c.muted, background: c.infoSoft, bar: c.borderStrong },
    due: { label: 'Due now', color: c.warning, background: c.warningSoft, bar: c.accent },
    late: { label: 'Late', color: c.danger, background: c.dangerSoft, bar: c.danger },
    upcoming: { label: formatTime(time), color: c.info, background: c.infoSoft, bar: c.border },
  }[state];
}

const segmentTransition = (Platform.OS === 'web'
  ? { transitionProperty: 'background-color', transitionDuration: `${motion.slow}ms` }
  : {}) as ViewStyle;

/** One segment per dose today, coloured by its state, so the day reads at a glance. */
function DayMeter({ states }: { states: SlotState[] }) {
  const c = useColors();
  return (
    <View style={styles.meter} accessible={false}>
      {states.map((s, i) => (
        <View
          key={i}
          style={[styles.segment, { backgroundColor: stateStyle(s, c, '00:00').bar }, segmentTransition]}
        />
      ))}
    </View>
  );
}

function DoseEntry({
  slot,
  med,
  person,
  log,
  now,
}: {
  slot: DoseSlot;
  med: Medication;
  person: Person | undefined;
  log: DoseLog | undefined;
  now: Date;
}) {
  const c = useColors();
  const recordDose = useCare((s) => s.recordDose);
  const undoDose = useCare((s) => s.undoDose);
  const state = slotState(slot, log, now);
  const s = stateStyle(state, c, slot.time);
  const name = shortName(med.name);

  return (
    <Animated.View layout={listLayout} style={[styles.entry, state === 'late' ? { backgroundColor: `${c.danger}12` } : null]}>
      <Row
        left={<Monogram name={person?.name ?? '?'} color={person?.color ?? c.muted} />}
        title={
          <View style={styles.titleLine}>
            <T variant="heading" style={{ flexShrink: 1 }}>
              {name}
            </T>
            <FadeIn key={state}>
              <Badge label={s.label} color={s.color} background={s.background} />
            </FadeIn>
          </View>
        }
        subtitle={[person?.name, med.doseAmount, med.instructions].filter(Boolean).join(' · ')}
        onPress={() => router.push(`/med/${med.id}`)}
        accessibilityLabel={`${name} for ${person?.name ?? 'unknown'}, ${s.label}. Details`}
      />
      {log ? (
        <FadeIn key="recorded" style={styles.recorded}>
          <Ionicons
            name={log.status === 'given' ? 'checkmark-circle' : 'remove-circle-outline'}
            size={16}
            color={log.status === 'given' ? c.ok : c.muted}
          />
          <T variant="small" style={{ flex: 1 }}>
            {log.status === 'given' ? 'Given' : 'Skipped'} at {formatClock(new Date(log.at))} by {log.by}
          </T>
          <Button title="Undo" kind="ghost" compact onPress={() => undoDose(log.id)} />
        </FadeIn>
      ) : (
        <FadeIn key="actions" style={styles.actions}>
          <Button
            title="Given"
            icon="checkmark"
            compact
            style={{ flex: 1 }}
            accessibilityLabel={`Mark ${name} for ${person?.name ?? 'this person'} as given`}
            onPress={() => recordDose({ medId: med.id, slotKey: slot.key, status: 'given' })}
          />
          <Button
            title="Skip"
            kind="secondary"
            compact
            style={{ flex: 1 }}
            accessibilityLabel={`Mark ${name} as skipped`}
            onPress={() => recordDose({ medId: med.id, slotKey: slot.key, status: 'skipped' })}
          />
        </FadeIn>
      )}
    </Animated.View>
  );
}

function AsNeededEntry({ med, person, logs, now }: { med: Medication; person: Person | undefined; logs: DoseLog[]; now: Date }) {
  const c = useColors();
  const recordDose = useCare((s) => s.recordDose);
  const { last, nextAllowedAt, givenToday } = asNeededStatus(med, logs, now);
  return (
    <Animated.View layout={listLayout} style={styles.entry}>
      <Row
        left={<Monogram name={person?.name ?? '?'} color={person?.color ?? c.muted} />}
        title={shortName(med.name)}
        subtitle={
          last
            ? `Last given ${formatClock(new Date(last.at))}${dateKey(new Date(last.at)) === dateKey(now) ? '' : ' (before today)'} · ${givenToday} today`
            : `${person?.name ?? ''} · not given yet`
        }
        onPress={() => router.push(`/med/${med.id}`)}
      />
      <View style={styles.recorded}>
        <T variant="small" style={{ flex: 1 }}>
          {nextAllowedAt ? `Next dose allowed after ${formatClock(nextAllowedAt)}` : 'Can be given now'}
        </T>
        <Button title="Log a dose" kind="secondary" icon="add" compact onPress={() => recordDose({ medId: med.id, status: 'given' })} />
      </View>
    </Animated.View>
  );
}

function SafetyBanner({ person, meds }: { person: Person; meds: Medication[] }) {
  const { findings } = useSafetyCheck(person, meds);
  const strong = findings.filter((f) => f.strength === 'avoid').length;
  const caution = findings.filter((f) => f.strength === 'caution').length;
  if (strong + caution === 0) return null;
  const parts = [strong ? `${strong} strong warning${strong > 1 ? 's' : ''}` : '', caution ? `${caution} to check` : '']
    .filter(Boolean)
    .join(', ');
  return (
    <Notice tone={strong ? 'danger' : 'warning'} icon="shield-checkmark-outline" title={`${person.name}: ${parts}`}>
      <View style={{ alignItems: 'flex-start', marginLeft: -space.sm }}>
        <Button title="Review safety check" kind="ghost" compact onPress={() => router.push(`/person/${person.id}/safety`)} />
      </View>
    </Notice>
  );
}

export default function TodayScreen() {
  const c = useColors();
  const people = useCare((s) => s.people);
  const meds = useCare((s) => s.meds);
  const logs = useCare((s) => s.logs);
  const now = useNow();
  const today = dateKey(now);

  const active = useMemo(() => meds.filter((m) => m.active), [meds]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const slots = useMemo(() => slotsForDay(active, now), [active, today]);
  const bySlot = useMemo(() => logsBySlot(logs), [logs]);
  const personById = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);
  const medById = useMemo(() => new Map(meds.map((m) => [m.id, m])), [meds]);
  const asNeeded = active.filter((m) => m.schedule.kind === 'as-needed');
  const lowSupply = active.filter(needsRefill);
  const eyebrow = formatDateLong(now);

  if (people.length === 0) {
    return (
      <Screen title="Today" eyebrow={eyebrow}>
        <EmptyState
          icon="heart-outline"
          title="Who are you caring for?"
          body="Add the person whose medicines you help with. You can add more people later, such as a parent and a child."
          action={<Button title="Add a person" icon="person-add-outline" onPress={() => router.push('/person/new')} />}
        />
      </Screen>
    );
  }

  const states = slots.map((s) => slotState(s, bySlot.get(s.key), now));
  const recorded = slots.filter((s) => bySlot.has(s.key)).length;
  const late = states.filter((s) => s === 'late').length;
  const times = [...new Set(slots.map((s) => s.time))];

  return (
    <Screen title="Today" eyebrow={eyebrow}>
      {slots.length > 0 ? (
        <View style={{ gap: space.sm }} accessibilityLiveRegion="polite">
          <View style={styles.summary}>
            <T variant="body" style={{ fontWeight: '500' }}>
              {recorded === slots.length ? 'Every dose recorded' : `${recorded} of ${slots.length} doses recorded`}
            </T>
            {late > 0 ? (
              <T variant="small" color={c.danger} style={{ fontWeight: '600' }}>
                {late} late
              </T>
            ) : null}
          </View>
          <DayMeter states={states} />
        </View>
      ) : (
        <T variant="muted">No scheduled doses today.</T>
      )}

      {/* One slot for all alerts: a banner with nothing to say renders nothing and leaves no gap. */}
      <View style={{ gap: space.sm }}>
        {people.map((p) => (
          <SafetyBanner key={p.id} person={p} meds={meds.filter((m) => m.personId === p.id)} />
        ))}
        {lowSupply.map((m) => (
          <Notice key={m.id} tone="warning" icon="cube-outline" title={`Refill soon: ${shortName(m.name)}`}>
            {`About ${daysOfSupply(m)} days left for ${personById.get(m.personId)?.name ?? 'this person'}.`}
          </Notice>
        ))}
      </View>

      {active.length === 0 ? (
        <EmptyState
          icon="medkit-outline"
          title="Add the first medicine"
          body="Search by brand or generic name. Dawa shows the FDA label's side effects and checks it against the other medicines."
          action={
            <Button
              title="Add a medicine"
              icon="add"
              onPress={() => router.push({ pathname: '/med/add', params: { personId: people[0].id } })}
            />
          }
        />
      ) : null}

      {times.map((time) => {
        const group = slots.filter((s) => s.time === time);
        const groupLate = group.some((s) => slotState(s, bySlot.get(s.key), now) === 'late');
        const [clock, suffix] = formatTime(time).split(' ');
        return (
          <View key={time} style={styles.group}>
            <View style={styles.timeCol}>
              <T variant="mono" style={{ fontSize: 17 }} color={groupLate ? c.danger : c.text}>
                {clock}
              </T>
              <T variant="label" style={{ letterSpacing: 0.6 }}>
                {suffix}
              </T>
              <View style={[styles.rail, { backgroundColor: c.border }]} />
            </View>
            <Card style={styles.groupCard}>
              {group.map((slot, i) => (
                <View key={slot.key}>
                  {i > 0 ? <Divider /> : null}
                  <DoseEntry
                    slot={slot}
                    med={medById.get(slot.medId)!}
                    person={personById.get(slot.personId)}
                    log={bySlot.get(slot.key)}
                    now={now}
                  />
                </View>
              ))}
            </Card>
          </View>
        );
      })}

      {asNeeded.length > 0 ? <SectionTitle>As needed</SectionTitle> : null}
      {asNeeded.length > 0 ? (
        <Card style={styles.groupCard}>
          {asNeeded.map((m, i) => (
            <View key={m.id}>
              {i > 0 ? <Divider /> : null}
              <AsNeededEntry med={m} person={personById.get(m.personId)} logs={logs} now={now} />
            </View>
          ))}
        </Card>
      ) : null}

      {active.length > 0 ? (
        <View style={styles.footer}>
          <Ionicons name="information-circle-outline" size={16} color={c.muted} />
          <T variant="small" style={{ flex: 1 }}>
            Doses show as due 30 minutes before their time and late an hour after.
          </T>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  summary: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.md },
  meter: { flexDirection: 'row', gap: 3, height: 6 },
  segment: { flex: 1, borderRadius: radius.xs },
  group: { flexDirection: 'row', gap: space.md },
  timeCol: { width: 52, alignItems: 'flex-start', paddingTop: space.md, gap: 0 },
  rail: { width: StyleSheet.hairlineWidth, flex: 1, marginTop: space.sm, marginLeft: 6 },
  groupCard: { flex: 1, gap: 0, paddingVertical: space.xs, paddingHorizontal: space.lg, overflow: 'hidden' },
  entry: { paddingVertical: space.sm, gap: space.xs, marginHorizontal: -space.lg, paddingHorizontal: space.lg },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
  actions: { flexDirection: 'row', gap: space.sm, paddingLeft: 40, paddingBottom: space.xs },
  recorded: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingLeft: 40, minHeight: 40 },
  footer: { flexDirection: 'row', gap: space.sm, alignItems: 'center' },
});
