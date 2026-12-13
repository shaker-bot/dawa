import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';

import { daysOfSupply, describeSchedule, needsRefill, shortName } from '@/lib/schedule';
import { useCare } from '@/store/care';
import { useSafetyCheck } from '@/store/drugs';
import { Disclaimer, FindingCard } from '@/ui/drug-info';
import {
  Avatar,
  Badge,
  Button,
  Chip,
  EmptyState,
  HStack,
  ListGroup,
  ListItem,
  Loading,
  Notice,
  PageHeader,
  Screen,
  Section,
  Text,
} from '@/ui/kit';

export default function PersonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const person = useCare((s) => s.people.find((p) => p.id === id));
  const allMeds = useCare((s) => s.meds);
  const meds = useMemo(() => allMeds.filter((m) => m.personId === id), [allMeds, id]);
  const active = meds.filter((m) => m.active);
  const stopped = meds.filter((m) => !m.active);
  const { findings, pending } = useSafetyCheck(person, meds);

  if (!person) {
    return (
      <Screen>
        <Text variant="body" tone="secondary">
          This person was removed.
        </Text>
      </Screen>
    );
  }

  const important = findings.filter((f) => f.strength === 'avoid' || f.strength === 'caution');
  const addMedicine = () => router.push({ pathname: '/med/add', params: { personId: person.id } });

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: person.name,
          headerRight: () => <Button title="Edit" kind="ghost" size="sm" onPress={() => router.push(`/person/${person.id}/edit`)} />,
        }}
      />

      <PageHeader
        leading={<Avatar name={person.name} color={person.color} size="lg" />}
        eyebrow={`${active.length} active ${active.length === 1 ? 'medicine' : 'medicines'}`}
        title={person.name}
      />

      <HStack gap="sm" wrap>
        <Text variant="label" tone="default">
          Allergies
        </Text>
        {person.allergies.length ? (
          person.allergies.map((a) => <Chip key={a} label={a} icon="alert-circle-outline" />)
        ) : (
          <Text variant="bodySmall">None recorded</Text>
        )}
      </HStack>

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
                  subtitle={`${m.doseAmount} · ${describeSchedule(m.schedule)}${days !== undefined ? ` · ${days} days left` : ''}`}
                  trailing={needsRefill(m) ? <Badge label="Refill" tone="warning" icon="cube-outline" /> : undefined}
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
          {important.slice(0, 3).map((f) => (
            <FindingCard key={f.id} finding={f} />
          ))}
          {important.length > 3 ? (
            <Button
              title={`See all ${findings.length} findings`}
              kind="secondary"
              onPress={() => router.push(`/person/${person.id}/safety`)}
            />
          ) : null}
          <Disclaimer />
        </Section>
      ) : null}

      {stopped.length > 0 ? (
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
      ) : null}

      {person.notes ? (
        <Section title="Notes">
          <Text variant="body">{person.notes}</Text>
        </Section>
      ) : null}
    </Screen>
  );
}
