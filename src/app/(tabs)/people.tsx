import { router } from 'expo-router';
import { View } from 'react-native';

import { useDataSynced } from '@/store/auth';
import { useCare } from '@/store/care';
import { Button, Card, Divider, EmptyState, Monogram, Row, Screen, T } from '@/ui/components';
import { space } from '@/ui/theme';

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
          <Button title="Add" icon="person-add-outline" kind="secondary" compact onPress={() => router.push('/person/new')} />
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
        <Card style={{ gap: 0, paddingVertical: space.xs }}>
          {people.map((p, i) => {
            const active = meds.filter((m) => m.personId === p.id && m.active).length;
            return (
              <View key={p.id}>
                {i > 0 ? <Divider /> : null}
                <Row
                  left={<Monogram name={p.name} color={p.color} size={36} />}
                  title={p.name}
                  subtitle={`${active} ${active === 1 ? 'medicine' : 'medicines'}${
                    p.allergies.length ? ` · Allergies: ${p.allergies.join(', ')}` : ''
                  }`}
                  onPress={() => router.push(`/person/${p.id}`)}
                  accessibilityLabel={`${p.name}, ${active} medicines`}
                />
              </View>
            );
          })}
        </Card>
      )}
      <T variant="small">
        {synced ? 'Saved to your account and on this device.' : 'Everything is stored on this device.'} Sharing with other
        caregivers is coming in a later version.
      </T>
    </Screen>
  );
}
