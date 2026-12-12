import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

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
} from '@/lib/schedule';
import { useCare } from '@/store/care';
import { useSafetyCheck } from '@/store/drugs';
import { Badge, Button, Card, Dot, EmptyState, Notice, Row, Screen, SectionTitle, T } from '@/ui/components';
import { space, useColors } from '@/ui/theme';

function DoseRow({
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
  const badge = {
    given: { label: 'Given', color: c.ok, background: c.okSoft },
    skipped: { label: 'Skipped', color: c.muted, background: c.infoSoft },
    due: { label: 'Due now', color: c.warning, background: c.warningSoft },
    late: { label: 'Late', color: c.danger, background: c.dangerSoft },
    upcoming: { label: formatTime(slot.time), color: c.info, background: c.infoSoft },
  }[state];

  return (
    <Card style={state === 'late' ? { borderColor: c.danger } : undefined}>
      <View style={styles.doseHeader}>
        <View style={styles.personLine}>
          <Dot color={person?.color ?? c.muted} />
          <T variant="small" style={{ fontWeight: '600' }}>
            {person?.name ?? 'Unknown'}
          </T>
        </View>
        <Badge {...badge} />
      </View>
      <Row
        title={shortName(med.name)}
        subtitle={[med.doseAmount, med.instructions].filter(Boolean).join(' · ')}
        onPress={() => router.push(`/med/${med.id}`)}
        accessibilityLabel={`${shortName(med.name)} details`}
      />
      {log ? (
        <View style={styles.recorded}>
          <T variant="small" style={{ flex: 1 }}>
            {log.status === 'given' ? 'Given' : 'Skipped'} at {formatClock(new Date(log.at))} by {log.by}
          </T>
          <Button title="Undo" kind="ghost" compact onPress={() => undoDose(log.id)} />
        </View>
      ) : (
        <View style={styles.actions}>
          <Button
            title="Given"
            icon="checkmark"
            compact
            style={{ flex: 1 }}
            accessibilityLabel={`Mark ${shortName(med.name)} for ${person?.name ?? 'this person'} as given`}
            onPress={() => recordDose({ medId: med.id, slotKey: slot.key, status: 'given' })}
          />
          <Button
            title="Skip"
            kind="secondary"
            compact
            style={{ flex: 1 }}
            accessibilityLabel={`Mark ${shortName(med.name)} as skipped`}
            onPress={() => recordDose({ medId: med.id, slotKey: slot.key, status: 'skipped' })}
          />
        </View>
      )}
    </Card>
  );
}

function AsNeededRow({ med, person, logs, now }: { med: Medication; person: Person | undefined; logs: DoseLog[]; now: Date }) {
  const c = useColors();
  const recordDose = useCare((s) => s.recordDose);
  const { last, nextAllowedAt, givenToday } = asNeededStatus(med, logs, now);
  return (
    <Card>
      <View style={styles.personLine}>
        <Dot color={person?.color ?? c.muted} />
        <T variant="small" style={{ fontWeight: '600' }}>
          {person?.name}
        </T>
      </View>
      <Row
        title={shortName(med.name)}
        subtitle={
          last
            ? `Last given ${formatClock(new Date(last.at))}${dateKey(new Date(last.at)) === dateKey(now) ? '' : ' (before today)'} · ${givenToday} today`
            : 'Not given yet'
        }
        onPress={() => router.push(`/med/${med.id}`)}
      />
      {nextAllowedAt ? <T variant="small">Next dose allowed after {formatClock(nextAllowedAt)}</T> : null}
      <Button
        title="Log a dose"
        kind="secondary"
        icon="add"
        compact
        onPress={() => recordDose({ medId: med.id, status: 'given' })}
      />
    </Card>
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
      <View style={{ alignItems: 'flex-start' }}>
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

  if (people.length === 0) {
    return (
      <Screen>
        <T variant="hero">Dawa</T>
        <EmptyState
          icon="heart-outline"
          title="Who are you caring for?"
          body="Add the person whose medicines you help with. You can add more people later, such as a parent and a child."
          action={<Button title="Add a person" icon="person-add-outline" onPress={() => router.push('/person/new')} />}
        />
      </Screen>
    );
  }

  const recorded = slots.filter((s) => bySlot.has(s.key)).length;
  const times = [...new Set(slots.map((s) => s.time))];

  return (
    <Screen>
      <View style={{ gap: 2 }}>
        <T variant="label">{formatDateLong(now)}</T>
        <T variant="title">
          {slots.length === 0
            ? 'No scheduled doses today'
            : recorded === slots.length
              ? 'All doses recorded'
              : `${recorded} of ${slots.length} doses recorded`}
        </T>
      </View>

      {people.map((p) => (
        <SafetyBanner key={p.id} person={p} meds={meds.filter((m) => m.personId === p.id)} />
      ))}

      {lowSupply.map((m) => (
        <Notice key={m.id} tone="warning" icon="cube-outline" title={`Refill soon: ${shortName(m.name)}`}>
          {`About ${daysOfSupply(m)} days left for ${personById.get(m.personId)?.name ?? 'this person'}.`}
        </Notice>
      ))}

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

      {times.map((time) => (
        <View key={time} style={{ gap: space.sm }}>
          <SectionTitle>{formatTime(time)}</SectionTitle>
          {slots
            .filter((s) => s.time === time)
            .map((slot) => (
              <DoseRow
                key={slot.key}
                slot={slot}
                med={medById.get(slot.medId)!}
                person={personById.get(slot.personId)}
                log={bySlot.get(slot.key)}
                now={now}
              />
            ))}
        </View>
      ))}

      {asNeeded.length > 0 ? (
        <View style={{ gap: space.sm }}>
          <SectionTitle>As needed</SectionTitle>
          {asNeeded.map((m) => (
            <AsNeededRow key={m.id} med={m} person={personById.get(m.personId)} logs={logs} now={now} />
          ))}
        </View>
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
  doseHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  personLine: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  actions: { flexDirection: 'row', gap: space.sm },
  recorded: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  footer: { flexDirection: 'row', gap: space.sm, alignItems: 'center' },
});
