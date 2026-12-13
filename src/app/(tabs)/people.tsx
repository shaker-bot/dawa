import { router } from 'expo-router';

import { useDataSynced } from '@/store/auth';
import { useCare } from '@/store/care';
import { Avatar, Button, EmptyState, ListGroup, ListItem, Screen, Text } from '@/ui/kit';

export default function PeopleScreen() {
  const people = useCare((s) => s.people);
  const meds = useCare((s) => s.meds);
  const synced = useDataSynced();

  return (
    <Screen
      title="People"
      eyebrow={people.length ? `${people.length} in your care` : 'Your household'}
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
            const active = meds.filter((m) => m.personId === p.id && m.active).length;
            return (
              <ListItem
                key={p.id}
                leading={<Avatar name={p.name} color={p.color} />}
                title={p.name}
                subtitle={`${active} ${active === 1 ? 'medicine' : 'medicines'}${
                  p.allergies.length ? ` · Allergies: ${p.allergies.join(', ')}` : ''
                }`}
                onPress={() => router.push(`/person/${p.id}`)}
                accessibilityLabel={`${p.name}, ${active} medicines`}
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
