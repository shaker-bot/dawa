import { router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet } from 'react-native';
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
  type SlotState,
  slotState,
} from '@/lib/schedule';
import { useCare } from '@/store/care';
import { useSafetyCheck } from '@/store/drugs';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  HStack,
  Icon,
  ListGroup,
  ListItem,
  Notice,
  PressableBase,
  ProgressMeter,
  Screen,
  Section,
  Text,
  VStack,
} from '@/ui/kit';
import { FadeIn, listLayout } from '@/ui/motion';
import { doseStatus, space, useColors } from '@/ui/theme';

/** "Late, due at 7:30 AM": a dose's state in words, with the colour and icon that go with it. */
function stateLine(state: SlotState, time: string): { text: string; tone: 'danger' | 'warning' | 'secondary' } | null {
  switch (state) {
    case 'late':
      return { text: `Late, due at ${formatTime(time)}`, tone: 'danger' };
    case 'due':
      return { text: `Due now, at ${formatTime(time)}`, tone: 'warning' };
    case 'upcoming':
      return { text: `Next, at ${formatTime(time)}`, tone: 'secondary' };
    default:
      return null;
  }
}

/**
 * The dose to give next, set large at the top of the page with its two actions: the late or due
 * dose that has waited longest, or else the next one coming up.
 */
function NextDose({ slot, med, person, now }: { slot: DoseSlot; med: Medication; person: Person | undefined; now: Date }) {
  const c = useColors();
  const recordDose = useCare((s) => s.recordDose);
  const state = slotState(slot, undefined, now);
  const status = doseStatus(state, c, slot.time);
  const line = stateLine(state, slot.time);
  const name = shortName(med.name);
  const dose = [med.doseAmount, med.instructions].filter(Boolean).join(' · ');

  return (
    <FadeIn key={slot.key}>
      <Card padding="xl" gap="xl" accessibilityLiveRegion="polite">
        <PressableBase
          scaleTo={1}
          accessibilityRole="button"
          accessibilityLabel={`${name} for ${person?.name ?? 'unknown'}, ${status.label}. Details`}
          onPress={() => router.push(`/med/${med.id}`)}
          style={() => styles.nextHead}>
          <VStack gap="sm" grow>
            {line ? (
              <HStack gap="xs">
                <Icon name={status.icon} size="sm" tone={line.tone} />
                <Text variant="body" weight="semibold" tone={line.tone}>
                  {line.text}
                </Text>
              </HStack>
            ) : null}
            <VStack gap="xxs">
              <Text variant="title">{name}</Text>
              {dose ? <Text variant="body">{dose}</Text> : null}
            </VStack>
            <HStack gap="sm">
              <Avatar name={person?.name ?? '?'} color={person?.color ?? c.textSecondary} size="sm" />
              <Text variant="body" tone="secondary" grow>
                {person?.name ?? 'Unknown person'}
              </Text>
            </HStack>
          </VStack>
          <Icon name="chevron-forward" tone="tertiary" />
        </PressableBase>
        <HStack gap="sm">
          <Button
            title="Given"
            icon="checkmark"
            grow
            accessibilityLabel={`Mark ${name} for ${person?.name ?? 'this person'} as given`}
            onPress={() => recordDose({ medId: med.id, slotKey: slot.key, status: 'given' })}
          />
          <Button
            title="Skip"
            kind="secondary"
            grow
            accessibilityLabel={`Mark ${name} as skipped`}
            onPress={() => recordDose({ medId: med.id, slotKey: slot.key, status: 'skipped' })}
          />
        </HStack>
      </Card>
    </FadeIn>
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
  const status = doseStatus(state, c, slot.time);
  const name = shortName(med.name);
  const needsAction = state === 'late' || state === 'due';

  return (
    <Animated.View layout={listLayout}>
      <ListItem
        leading={<Avatar name={person?.name ?? '?'} color={person?.color ?? c.textSecondary} />}
        title={
          <VStack gap="xxs">
            <Text variant="heading">{name}</Text>
            {needsAction ? (
              <FadeIn key={state}>
                <HStack gap="xs">
                  <Icon name={status.icon} size="sm" tone={state === 'late' ? 'danger' : 'warning'} />
                  <Text variant="bodySmall" weight="semibold" tone={state === 'late' ? 'danger' : 'warning'}>
                    {status.label}
                  </Text>
                </HStack>
              </FadeIn>
            ) : null}
          </VStack>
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
            {/* A dose that needs giving now gets full-width buttons; a later one keeps two quiet ones. */}
            <HStack gap="sm">
              <Button
                title="Given"
                icon="checkmark"
                kind={needsAction ? 'primary' : 'tonal'}
                size="sm"
                grow={needsAction}
                accessibilityLabel={`Mark ${name} for ${person?.name ?? 'this person'} as given`}
                onPress={() => recordDose({ medId: med.id, slotKey: slot.key, status: 'given' })}
              />
              <Button
                title="Skip"
                kind={needsAction ? 'secondary' : 'ghost'}
                size="sm"
                grow={needsAction}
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
  const parts = [strong ? `${strong} strong warning${strong > 1 ? 's' : ''}` : '', caution ? `${caution} caution${caution > 1 ? 's' : ''}` : '']
    .filter(Boolean)
    .join(' and ');
  return (
    <Notice
      tone={strong ? 'danger' : 'warning'}
      icon="shield-checkmark-outline"
      title={`Safety check for ${person.name}`}
      action={<Button title="Review safety check" kind="ghost" size="sm" onPress={() => router.push(`/person/${person.id}/safety`)} />}>
      {`${parts} in the drug labels.`}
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
  const date = formatDateLong(now);

  if (people.length === 0) {
    return (
      <Screen title="Today" subtitle={date}>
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
  const open = slots.filter((s) => !bySlot.has(s.key));
  // The dose that has waited longest among those due or late, or else the next one coming up.
  const next = open.find((s) => slotState(s, undefined, now) !== 'upcoming') ?? open[0];
  const rest = slots.filter((s) => s !== next);
  const times = [...new Set(rest.map((s) => s.time))];
  const progress = [
    recorded === slots.length ? 'Every dose recorded' : `${recorded} of ${slots.length} doses recorded`,
    late > 0 ? `${late} late` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Screen title="Today" subtitle={date}>
      {slots.length > 0 ? (
        <VStack gap="sm" accessibilityLiveRegion="polite">
          <ProgressMeter segments={states.map((s) => doseStatus(s, c, '00:00').bar)} />
          <Text variant="bodySmall">{progress}</Text>
        </VStack>
      ) : (
        <Text variant="body" tone="secondary">
          No scheduled doses today.
        </Text>
      )}

      {next ? (
        <NextDose
          slot={next}
          med={medById.get(next.medId)!}
          person={personById.get(next.personId)}
          now={now}
        />
      ) : null}

      {/* One slot for all alerts: a banner with nothing to say renders nothing and leaves no gap. */}
      <VStack gap="sm">
        {people.map((p) => (
          <SafetyBanner key={p.id} person={p} meds={meds.filter((m) => m.personId === p.id)} />
        ))}
        {lowSupply.map((m) => (
          <Notice key={m.id} tone="warning" icon="cube-outline" title={`Refill ${shortName(m.name)} soon`}>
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

      {times.length > 0 ? (
        <Section title={next ? 'The rest of today' : 'Today\'s doses'}>
          {times.map((time) => {
            const group = rest.filter((s) => s.time === time);
            const groupLate = group.some((s) => slotState(s, bySlot.get(s.key), now) === 'late');
            return (
              <VStack key={time} gap="sm" style={styles.timeGroup}>
                <Text variant="numeric" tone={groupLate ? 'danger' : 'secondary'} accessibilityRole="header">
                  {formatTime(time)}
                </Text>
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
        </Section>
      ) : null}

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
        <Text variant="bodySmall">Doses show as due 30 minutes before their time, and as late an hour after.</Text>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  nextHead: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  // Each time sits a little apart from the one before, closer than a new section.
  timeGroup: { marginTop: space.xs },
});
