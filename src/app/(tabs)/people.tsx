import { router } from 'expo-router';

import { needsRefill } from '@/lib/schedule';
import { useDataSynced } from '@/store/auth';
import { useCare } from '@/store/care';
import { useSafetyChecks } from '@/store/drugs';
import { Avatar, Badge, Button, EmptyState, HStack, ListGroup, ListItem, Screen, Text, VStack } from '@/ui/kit';

export default function PeopleScreen() {
  const people = useCare((s) => s.people);
  const meds = useCare((s) => s.meds);
  const checks = useSafetyChecks(people, meds);
  const synced = useDataSynced();

  return (
    <Screen
      title="People"
      subtitle={people.length ? 'Everyone whose medicines you look after' : undefined}
      headerRight={
        people.length ? (
          <Button title="Add" icon="person-add-outline" kind="tonal" size="sm" onPress={() => router.push('/person/new')} />
        ) : undefined
      }>
      {people.length === 0 ? (
        <EmptyState
          icon="people-outline"
          title="No one added yet"
          body="Add each person you help with medicines. Their medicines, allergies and safety check are kept separately."
          action={<Button title="Add a person" icon="person-add-outline" onPress={() => router.push('/person/new')} />}
        />
      ) : (
        <ListGroup>
          {people.map((p) => {
            const mine = meds.filter((m) => m.personId === p.id && m.active);
            const findings = checks.find((c) => c.person.id === p.id)?.check.findings ?? [];
            const strong = findings.filter((f) => f.strength === 'avoid').length;
            const caution = findings.filter((f) => f.strength === 'caution').length;
            const refills = mine.filter(needsRefill).length;
            const summary = `${mine.length} ${mine.length === 1 ? 'medicine' : 'medicines'}${
              p.allergies.length ? ` · Allergic to ${p.allergies.join(', ')}` : ''
            }`;
            // What needs a look for this person, said in words so it does not rest on colour.
            const flags = [
              strong ? { label: `${strong} strong warning${strong > 1 ? 's' : ''}`, tone: 'danger' as const } : null,
              caution ? { label: `${caution} caution${caution > 1 ? 's' : ''}`, tone: 'warning' as const } : null,
              refills ? { label: refills > 1 ? `${refills} refills due` : 'Refill due', tone: 'warning' as const } : null,
            ].filter((f) => f !== null);
            return (
              <ListItem
                key={p.id}
                leading={<Avatar name={p.name} color={p.color} />}
                title={p.name}
                subtitle={
                  <VStack gap="xs">
                    <Text variant="bodySmall">{summary}</Text>
                    {flags.length ? (
                      <HStack gap="xs" wrap>
                        {flags.map((f) => (
                          <Badge key={f.label} label={f.label} tone={f.tone} />
                        ))}
                      </HStack>
                    ) : null}
                  </VStack>
                }
                onPress={() => router.push(`/person/${p.id}`)}
                accessibilityLabel={[p.name, summary, ...flags.map((f) => f.label)].join(', ')}
              />
            );
          })}
        </ListGroup>
      )}
      <Text variant="bodySmall">
        {synced ? 'Saved to your account and on this device.' : 'Everything is stored on this device.'} Sharing with other
        caregivers is coming in a later version.
      </Text>
    </Screen>
  );
}
