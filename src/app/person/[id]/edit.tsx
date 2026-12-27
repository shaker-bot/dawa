import { router, useLocalSearchParams } from 'expo-router';

import { useCare } from '@/store/care';
import { confirm, Icon, ListGroup, ListItem, Screen, Text } from '@/ui/kit';
import { PersonForm } from '@/ui/person-form';

export default function EditPersonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const person = useCare((s) => s.people.find((p) => p.id === id));
  const updatePerson = useCare((s) => s.updatePerson);
  const removePerson = useCare((s) => s.removePerson);

  if (!person) {
    return (
      <Screen nav={{ title: 'Edit person', backHref: '/people', backLabel: 'People' }}>
        <Text variant="body" tone="secondary">
          This person was removed.
        </Text>
      </Screen>
    );
  }

  return (
    <Screen nav={{ title: 'Edit person', backHref: `/person/${person.id}`, backLabel: person.name }}>
      <PersonForm
        initial={person}
        submitLabel="Save changes"
        onSubmit={(value) => {
          updatePerson(person.id, value);
          router.back();
        }}
      />
      <ListGroup>
        <ListItem
          leading={<Icon name="trash-outline" size="lg" tone="danger" />}
          title={`Remove ${person.name}`}
          subtitle="Deletes their medicines and dose history too"
          destructive
          onPress={async () => {
            const ok = await confirm(
              `Remove ${person.name}?`,
              'Their medicines and dose history will be deleted.',
              'Remove',
              true,
            );
            if (ok) {
              removePerson(person.id);
              router.dismissTo('/people');
            }
          }}
        />
      </ListGroup>
    </Screen>
  );
}
