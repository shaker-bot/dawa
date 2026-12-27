import { router } from 'expo-router';
import { Fragment, type ReactNode, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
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
import { useSafetyChecks } from '@/store/drugs';
import {
  Avatar,
  Button,
  Card,
  Divider,
  EmptyState,
  HStack,
  Icon,
  IconTile,
  ListGroup,
  ListItem,
  PressableBase,
  ProgressMeter,
  Screen,
  Section,
  Text,
  VStack,
} from '@/ui/kit';
import { FadeIn, listLayout } from '@/ui/motion';
import { doseStatus, layout, size, space, typeScale, useColors, useColumns, useWide } from '@/ui/theme';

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

/**
 * One scheduled dose in the day's list. A dose that still needs giving shows its two actions; one
 * that is recorded shrinks to a single line with who gave it and an Undo.
 */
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
  const wide = useWide();
  const recordDose = useCare((s) => s.recordDose);
  const undoDose = useCare((s) => s.undoDose);
  const state = slotState(slot, log, now);
  const status = doseStatus(state, c, slot.time);
  const name = shortName(med.name);
  const needsAction = state === 'late' || state === 'due';
  const open = () => router.push(`/med/${med.id}`);
  const avatar = <Avatar name={person?.name ?? '?'} color={person?.color ?? c.textSecondary} />;
  const label = `${name} for ${person?.name ?? 'unknown'}, ${status.label}. Details`;

  if (log) {
    const given = log.status === 'given';
    return (
      <Animated.View layout={listLayout}>
        <ListItem
          leading={avatar}
          title={name}
          subtitle={
            <FadeIn key="recorded">
              <HStack gap="xs">
                <Icon name={given ? 'checkmark-circle' : 'remove-circle-outline'} size="sm" tone={given ? 'success' : 'secondary'} />
                <Text variant="bodySmall" grow>
                  {given ? 'Given' : 'Skipped'} at {formatClock(new Date(log.at))} by {log.by}
                </Text>
              </HStack>
            </FadeIn>
          }
          onPress={open}
          accessibilityLabel={label}
          action={
            <Button
              title="Undo"
              kind="ghost"
              size="sm"
              accessibilityLabel={`Undo ${name} for ${person?.name ?? 'this person'}`}
              onPress={() => undoDose(log.id)}
            />
          }
        />
      </Animated.View>
    );
  }

  // A dose that needs giving now gets strong buttons; a later one keeps two quiet ones.
  const actions = (grow: boolean) => (
    <>
      <Button
        title="Given"
        icon="checkmark"
        kind={needsAction ? 'primary' : 'tonal'}
        size="sm"
        grow={grow}
        accessibilityLabel={`Mark ${name} for ${person?.name ?? 'this person'} as given`}
        onPress={() => recordDose({ medId: med.id, slotKey: slot.key, status: 'given' })}
      />
      <Button
        title="Skip"
        kind={needsAction ? 'secondary' : 'ghost'}
        size="sm"
        grow={grow}
        accessibilityLabel={`Mark ${name} as skipped`}
        onPress={() => recordDose({ medId: med.id, slotKey: slot.key, status: 'skipped' })}
      />
    </>
  );

  return (
    <Animated.View layout={listLayout}>
      <ListItem
        leading={avatar}
        title={
          <VStack gap="xxs">
            <Text variant="subhead">{name}</Text>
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
        onPress={open}
        accessibilityLabel={label}
        // A wide row has room for the buttons at its end; on a phone they go under the name.
        action={wide ? actions(false) : undefined}>
        {wide ? null : (
          <FadeIn key="actions">
            <HStack gap="sm">{actions(needsAction)}</HStack>
          </FadeIn>
        )}
      </ListItem>
    </Animated.View>
  );
}

/**
 * A list of scheduled doses, grouped by time. On a wide screen it is one sheet with the times in a
 * column down its left edge, like a chart; on a phone each time is a small heading inside the sheet.
 */
function Schedule({
  slots,
  render,
  isLate,
}: {
  slots: DoseSlot[];
  render: (slot: DoseSlot) => ReactNode;
  isLate: (slot: DoseSlot) => boolean;
}) {
  const wide = useWide();
  const times = [...new Set(slots.map((s) => s.time))];
  const groups = times.map((time) => {
    const group = slots.filter((s) => s.time === time);
    return { time, group, late: group.some(isLate) };
  });

  if (wide) {
    return (
      <Card padding="none" gap={0}>
        {groups.map(({ time, group, late }, i) => (
          <Fragment key={time}>
            {i > 0 ? <Divider /> : null}
            <View style={styles.railRow}>
              <View style={styles.rail}>
                <Text variant="numeric" tone={late ? 'danger' : 'secondary'} accessibilityRole="header">
                  {formatTime(time)}
                </Text>
              </View>
              <View style={styles.railItems}>
                {group.map((slot, j) => (
                  <Fragment key={slot.key}>
                    {j > 0 ? <Divider inset /> : null}
                    {render(slot)}
                  </Fragment>
                ))}
              </View>
            </View>
          </Fragment>
        ))}
      </Card>
    );
  }

  return (
    <Card padding="none" gap={0}>
      {groups.map(({ time, group, late }, i) => (
        <Fragment key={time}>
          {i > 0 ? <Divider /> : null}
          <View style={styles.timeHead}>
            <Text variant="numeric" tone={late ? 'danger' : 'secondary'} accessibilityRole="header">
              {formatTime(time)}
            </Text>
          </View>
          {group.map((slot, j) => (
            <Fragment key={slot.key}>
              {j > 0 ? <Divider inset /> : null}
              {render(slot)}
            </Fragment>
          ))}
        </Fragment>
      ))}
    </Card>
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
        <HStack gap="sm" wrap>
          <Text variant="bodySmall" grow style={styles.allowed}>
            {nextAllowedAt ? `Next dose allowed after ${formatClock(nextAllowedAt)}` : 'Can be given now'}
          </Text>
          <Button title="Log a dose" kind="tonal" icon="add" size="sm" onPress={() => recordDose({ medId: med.id, status: 'given' })} />
        </HStack>
      </ListItem>
    </Animated.View>
  );
}

export default function TodayScreen() {
  const c = useColors();
  const columns = useColumns();
  const people = useCare((s) => s.people);
  const meds = useCare((s) => s.meds);
  const logs = useCare((s) => s.logs);
  const checks = useSafetyChecks(people, meds);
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
  const late = states.filter((s) => s === 'late').length;
  const open = slots.filter((s) => !bySlot.has(s.key));
  const recorded = slots.filter((s) => bySlot.has(s.key));
  // The dose that has waited longest among those due or late, or else the next one coming up.
  const next = open.find((s) => slotState(s, undefined, now) !== 'upcoming') ?? open[0];
  const later = open.filter((s) => s !== next);
  const progress = [
    recorded.length === slots.length ? 'Every dose recorded' : `${recorded.length} of ${slots.length} doses recorded`,
    late > 0 ? `${late} late` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const renderSlot = (slot: DoseSlot) => (
    <DoseEntry
      key={slot.key}
      slot={slot}
      med={medById.get(slot.medId)!}
      person={personById.get(slot.personId)}
      log={bySlot.get(slot.key)}
      now={now}
    />
  );
  const isLate = (slot: DoseSlot) => slotState(slot, bySlot.get(slot.key), now) === 'late';

  // Things that are not a dose but should not be missed: label warnings and medicines running low.
  const flagged = checks
    .map(({ person, check }) => ({
      person,
      strong: check.findings.filter((f) => f.strength === 'avoid').length,
      caution: check.findings.filter((f) => f.strength === 'caution').length,
    }))
    .filter((f) => f.strong + f.caution > 0);
  const attention =
    flagged.length + lowSupply.length > 0 ? (
      <Section title="Needs attention">
        <ListGroup>
          {flagged.map(({ person, strong, caution }) => (
            <ListItem
              key={person.id}
              leading={<IconTile icon="shield-checkmark-outline" tone={strong ? 'danger' : 'warning'} tileSize={size.avatar.md} />}
              title={`Safety check for ${person.name}`}
              subtitle={`${[strong ? `${strong} strong warning${strong > 1 ? 's' : ''}` : '', caution ? `${caution} caution${caution > 1 ? 's' : ''}` : '']
                .filter(Boolean)
                .join(' and ')} in the drug labels`}
              onPress={() => router.push(`/person/${person.id}/safety`)}
            />
          ))}
          {lowSupply.map((m) => (
            <ListItem
              key={m.id}
              leading={<IconTile icon="cube-outline" tone="warning" tileSize={size.avatar.md} />}
              title={`Refill ${shortName(m.name)} soon`}
              subtitle={`About ${daysOfSupply(m)} days left for ${personById.get(m.personId)?.name ?? 'this person'}`}
              onPress={() => router.push(`/med/${m.id}`)}
            />
          ))}
        </ListGroup>
      </Section>
    ) : null;

  const asNeededList =
    asNeeded.length > 0 ? (
      <Section title="As needed">
        <ListGroup>
          {asNeeded.map((m) => (
            <AsNeededEntry key={m.id} med={m} person={personById.get(m.personId)} logs={logs} now={now} />
          ))}
        </ListGroup>
      </Section>
    ) : null;

  // On a wide screen the alerts and as-needed medicines sit beside the schedule; on a phone they
  // take their place in the one column.
  const aside =
    columns && (attention || asNeededList) ? (
      <>
        {attention}
        {asNeededList}
      </>
    ) : undefined;

  return (
    <Screen title="Today" subtitle={date} aside={aside}>
      {slots.length > 0 ? (
        <VStack gap="sm" accessibilityLiveRegion="polite">
          <ProgressMeter segments={states.map((s) => doseStatus(s, c, '00:00').bar)} />
          <Text variant="bodySmall">{progress}</Text>
        </VStack>
      ) : active.length > 0 ? (
        <Text variant="body" tone="secondary">
          No scheduled doses today.
        </Text>
      ) : null}

      {next ? (
        <NextDose slot={next} med={medById.get(next.medId)!} person={personById.get(next.personId)} now={now} />
      ) : null}

      {aside ? null : attention}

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

      {later.length > 0 ? (
        <Section title="Still to give">
          <Schedule slots={later} render={renderSlot} isLate={isLate} />
        </Section>
      ) : null}

      {aside ? null : asNeededList}

      {recorded.length > 0 ? (
        <Section title="Recorded today">
          <Schedule slots={recorded} render={renderSlot} isLate={isLate} />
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
  railRow: { flexDirection: 'row' },
  // The time lines up with the name of the first dose beside it.
  rail: {
    width: layout.timeRailWidth,
    paddingLeft: space.lg,
    paddingTop: space.sm + space.xxs + (typeScale.subhead.lineHeight - typeScale.numeric.lineHeight) / 2,
  },
  railItems: { flex: 1, minWidth: 0 },
  timeHead: { paddingHorizontal: space.lg, paddingTop: space.md },
  // Keeps "Next dose allowed after…" on one line where there is room, and lets the button wrap under it where not.
  allowed: { minWidth: 160 },
});
