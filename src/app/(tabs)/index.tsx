import { router } from 'expo-router';
import { useMemo } from 'react';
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
} from '@/lib/schedule';
import { useCare } from '@/store/care';
import { useSafetyCheck } from '@/store/drugs';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  HStack,
  Icon,
  ListGroup,
  ListItem,
  Notice,
  ProgressMeter,
  Screen,
  Section,
  StatusPill,
  Text,
  VStack,
} from '@/ui/kit';
import { FadeIn, listLayout } from '@/ui/motion';
import { doseStatus, useColors } from '@/ui/theme';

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
  const status = doseStatus(state, c, slot.time);
  const name = shortName(med.name);

  return (
    <Animated.View layout={listLayout}>
      <ListItem
        tone={state === 'late' ? 'danger' : 'default'}
        leading={<Avatar name={person?.name ?? '?'} color={person?.color ?? c.textSecondary} />}
        title={
          <HStack gap="sm" wrap>
            <Text variant="heading">{name}</Text>
            <FadeIn key={state}>
              <StatusPill state={state} time={slot.time} />
            </FadeIn>
          </HStack>
        }
        subtitle={[person?.name, med.doseAmount, med.instructions].filter(Boolean).join(' · ')}
        onPress={() => router.push(`/med/${med.id}`)}
        accessibilityLabel={`${name} for ${person?.name ?? 'unknown'}, ${status.label}. Details`}>
        {log ? (
          <FadeIn key="recorded">
            <HStack gap="sm">
              <Icon
                name={log.status === 'given' ? 'checkmark-circle' : 'remove-circle-outline'}
                size="sm"
                tone={log.status === 'given' ? 'success' : 'secondary'}
              />
              <Text variant="bodySmall" grow>
                {log.status === 'given' ? 'Given' : 'Skipped'} at {formatClock(new Date(log.at))} by {log.by}
              </Text>
              <Button title="Undo" kind="ghost" size="sm" onPress={() => undoDose(log.id)} />
            </HStack>
          </FadeIn>
        ) : (
          <FadeIn key="actions">
            <HStack gap="sm">
              <Button
                title="Given"
                icon="checkmark"
                size="sm"
                grow
                accessibilityLabel={`Mark ${name} for ${person?.name ?? 'this person'} as given`}
                onPress={() => recordDose({ medId: med.id, slotKey: slot.key, status: 'given' })}
              />
              <Button
                title="Skip"
                kind="secondary"
                size="sm"
                grow
                accessibilityLabel={`Mark ${name} as skipped`}
                onPress={() => recordDose({ medId: med.id, slotKey: slot.key, status: 'skipped' })}
              />
            </HStack>
          </FadeIn>
        )}
      </ListItem>
    </Animated.View>
  );
}

function AsNeededEntry({ med, person, logs, now }: { med: Medication; person: Person | undefined; logs: DoseLog[]; now: Date }) {
  const c = useColors();
  const recordDose = useCare((s) => s.recordDose);
  const { last, nextAllowedAt, givenToday } = asNeededStatus(med, logs, now);
  return (
    <Animated.View layout={listLayout}>
      <ListItem
        leading={<Avatar name={person?.name ?? '?'} color={person?.color ?? c.textSecondary} />}
        title={shortName(med.name)}
        subtitle={
          last
            ? `Last given ${formatClock(new Date(last.at))}${dateKey(new Date(last.at)) === dateKey(now) ? '' : ' (before today)'} · ${givenToday} today`
            : `${person?.name ?? ''} · not given yet`
        }
        onPress={() => router.push(`/med/${med.id}`)}>
        <HStack gap="sm">
          <Text variant="bodySmall" grow>
            {nextAllowedAt ? `Next dose allowed after ${formatClock(nextAllowedAt)}` : 'Can be given now'}
          </Text>
          <Button title="Log a dose" kind="tonal" icon="add" size="sm" onPress={() => recordDose({ medId: med.id, status: 'given' })} />
        </HStack>
      </ListItem>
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
    <Notice
      tone={strong ? 'danger' : 'warning'}
      icon="shield-checkmark-outline"
      title={`${person.name}: ${parts}`}
      action={<Button title="Review safety check" kind="ghost" size="sm" onPress={() => router.push(`/person/${person.id}/safety`)} />}
    />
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
        <Card gap="md" accessibilityLiveRegion="polite">
          <HStack gap="md" justify="between">
            <Text variant="heading" grow>
              {recorded === slots.length ? 'Every dose recorded' : `${recorded} of ${slots.length} doses recorded`}
            </Text>
            {late > 0 ? <Badge label={`${late} late`} tone="danger" icon="alert-circle" /> : null}
          </HStack>
          <ProgressMeter segments={states.map((s) => doseStatus(s, c, '00:00').bar)} />
        </Card>
      ) : (
        <Text variant="body" tone="secondary">
          No scheduled doses today.
        </Text>
      )}

      {/* One slot for all alerts: a banner with nothing to say renders nothing and leaves no gap. */}
      <VStack gap="sm">
        {people.map((p) => (
          <SafetyBanner key={p.id} person={p} meds={meds.filter((m) => m.personId === p.id)} />
        ))}
        {lowSupply.map((m) => (
          <Notice key={m.id} tone="warning" icon="cube-outline" title={`Refill soon: ${shortName(m.name)}`}>
            {`About ${daysOfSupply(m)} days left for ${personById.get(m.personId)?.name ?? 'this person'}.`}
          </Notice>
        ))}
      </VStack>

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
        return (
          <VStack key={time} gap="sm">
            <HStack gap="sm">
              <Icon name="time-outline" size="sm" tone={groupLate ? 'danger' : 'secondary'} />
              <Text variant="numeric" tone={groupLate ? 'danger' : 'default'} accessibilityRole="header">
                {formatTime(time)}
              </Text>
            </HStack>
            <ListGroup>
              {group.map((slot) => (
                <DoseEntry
                  key={slot.key}
                  slot={slot}
                  med={medById.get(slot.medId)!}
                  person={personById.get(slot.personId)}
                  log={bySlot.get(slot.key)}
                  now={now}
                />
              ))}
            </ListGroup>
          </VStack>
        );
      })}

      {asNeeded.length > 0 ? (
        <Section title="As needed">
          <ListGroup>
            {asNeeded.map((m) => (
              <AsNeededEntry key={m.id} med={m} person={personById.get(m.personId)} logs={logs} now={now} />
            ))}
          </ListGroup>
        </Section>
      ) : null}

      {active.length > 0 ? (
        <HStack gap="sm">
          <Icon name="information-circle-outline" size="sm" />
          <Text variant="bodySmall" grow>
            Doses show as due 30 minutes before their time and late an hour after.
          </Text>
        </HStack>
      ) : null}
    </Screen>
  );
}
