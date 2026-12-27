import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';

import { daysOfSupply, describeSchedule, needsRefill, shortName } from '@/lib/schedule';
import { useCare } from '@/store/care';
import { useSafetyCheck } from '@/store/drugs';
import { Disclaimer, FindingList } from '@/ui/drug-info';
import {
  Avatar,
  Button,
  EmptyState,
  Fact,
  ListGroup,
  ListItem,
  Loading,
  Notice,
  PageHeader,
  Screen,
  Section,
  Text,
  VStack,
} from '@/ui/kit';
import { useColumns } from '@/ui/theme';

export default function PersonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const columns = useColumns();
  const person = useCare((s) => s.people.find((p) => p.id === id));
  const allMeds = useCare((s) => s.meds);
  const meds = useMemo(() => allMeds.filter((m) => m.personId === id), [allMeds, id]);
  const active = meds.filter((m) => m.active);
  const stopped = meds.filter((m) => !m.active);
  const { findings, pending } = useSafetyCheck(person, meds);

  if (!person) {
    return (
      <Screen nav={{ title: 'Person', backHref: '/people', backLabel: 'People' }}>
        <Text variant="body" tone="secondary">
          This person was removed.
        </Text>
      </Screen>
    );
  }

  const important = findings.filter((f) => f.strength === 'avoid' || f.strength === 'caution');
  const addMedicine = () => router.push({ pathname: '/med/add', params: { personId: person.id } });

  const facts = (
    <ListGroup>
      <Fact label="Allergies">
        {person.allergies.length ? (
          person.allergies.join(', ')
        ) : (
          <Text variant="body" tone="secondary" grow>
            None recorded
          </Text>
        )}
      </Fact>
      {person.notes ? <Fact label="Notes">{person.notes}</Fact> : null}
    </ListGroup>
  );

  const stoppedList =
    stopped.length > 0 ? (
      <Section title="Stopped">
        <ListGroup>
          {stopped.map((m) => (
            <ListItem
              key={m.id}
              title={shortName(m.name)}
              subtitle="Not checked for interactions"
              onPress={() => router.push(`/med/${m.id}`)}
            />
          ))}
        </ListGroup>
      </Section>
    ) : null;

  return (
    <Screen
      nav={{
        title: person.name,
        heading: false,
        backHref: '/people',
        backLabel: 'People',
        action: <Button title="Edit" kind="ghost" size="sm" onPress={() => router.push(`/person/${person.id}/edit`)} />,
      }}
      aside={
        columns ? (
          <>
            {facts}
            {stoppedList}
          </>
        ) : undefined
      }>
      <PageHeader
        leading={<Avatar name={person.name} color={person.color} size="lg" />}
        title={person.name}
        subtitle={`${active.length} ${active.length === 1 ? 'medicine' : 'medicines'}`}
      />

      {columns ? null : facts}

      <Section title="Medicines" action={<Button title="Add" icon="add" kind="tonal" size="sm" onPress={addMedicine} />}>
        {active.length === 0 ? (
          <EmptyState
            icon="medkit-outline"
            title={`No medicines for ${person.name} yet`}
            body="Include over-the-counter medicines and supplements too: they are a common source of interactions."
            action={<Button title="Add a medicine" icon="add" onPress={addMedicine} />}
          />
        ) : (
          <ListGroup>
            {active.map((m) => {
              const days = daysOfSupply(m);
              return (
                <ListItem
                  key={m.id}
                  title={shortName(m.name)}
                  subtitle={
                    <VStack gap="xxs">
                      <Text variant="bodySmall">{`${m.doseAmount} · ${describeSchedule(m.schedule)}`}</Text>
                      {days !== undefined ? (
                        <Text variant="bodySmall" tone={needsRefill(m) ? 'warning' : 'secondary'} weight={needsRefill(m) ? 'semibold' : undefined}>
                          {needsRefill(m) ? `${days} days left, refill soon` : `${days} days left`}
                        </Text>
                      ) : null}
                    </VStack>
                  }
                  accessibilityLabel={`${shortName(m.name)}, ${m.doseAmount}, ${describeSchedule(m.schedule)}${
                    days !== undefined ? `, ${days} days left${needsRefill(m) ? ', refill soon' : ''}` : ''
                  }`}
                  onPress={() => router.push(`/med/${m.id}`)}
                />
              );
            })}
          </ListGroup>
        )}
      </Section>

      {active.length > 0 ? (
        <Section
          title="Safety check"
          action={
            findings.length > 0 ? (
              <Button title="See all" kind="ghost" size="sm" onPress={() => router.push(`/person/${person.id}/safety`)} />
            ) : undefined
          }>
          {pending.length > 0 ? <Loading label={`Looking up ${pending.length} medicine(s) in FDA labels…`} /> : null}
          {pending.length === 0 && important.length === 0 ? (
            <Notice tone="success" icon="shield-checkmark-outline" title="Nothing flagged in the labels">
              {active.length === 1
                ? 'Add their other medicines, including over-the-counter ones, to check them together.'
                : findings.length > 0
                  ? `${findings.length} other mention(s) with milder wording. See all for details.`
                  : 'The FDA labels of these medicines do not mention each other.'}
            </Notice>
          ) : null}
          <FindingList findings={important.slice(0, 3)} />
          {important.length > 3 ? (
            <Button
              title={`See all ${findings.length} findings`}
              kind="secondary"
              self="start"
              onPress={() => router.push(`/person/${person.id}/safety`)}
            />
          ) : null}
          <Disclaimer />
        </Section>
      ) : null}

      {columns ? null : stoppedList}
    </Screen>
  );
}
