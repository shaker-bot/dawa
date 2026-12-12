import { router } from 'expo-router';
import { View } from 'react-native';

import { useCare } from '@/store/care';
import { Button, Card, Divider, Dot, EmptyState, Row, Screen, T } from '@/ui/components';
import { space } from '@/ui/theme';

export default function PeopleScreen() {
  const people = useCare((s) => s.people);
  const meds = useCare((s) => s.meds);

  return (
    <Screen>
      {people.length === 0 ? (
        <EmptyState
          icon="people-outline"
          title="No one added yet"
          body="Add each person you help with medicines. Their medicines, allergies and safety check are kept separately."
        />
      ) : (
        <Card style={{ gap: 0, paddingVertical: space.sm }}>
          {people.map((p, i) => {
            const active = meds.filter((m) => m.personId === p.id && m.active).length;
            return (
              <View key={p.id}>
                {i > 0 ? <Divider /> : null}
                <Row
                  left={<Dot color={p.color} size={14} />}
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
      <Button title="Add a person" icon="person-add-outline" onPress={() => router.push('/person/new')} />
      <T variant="small">
        Everything is stored on this device. Sharing with other caregivers is coming in a later version.
      </T>
    </Screen>
  );
}
