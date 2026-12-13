import { router, useLocalSearchParams } from 'expo-router';

import { useCare } from '@/store/care';
import { Button, confirm, Screen, Text } from '@/ui/kit';
import { PersonForm } from '@/ui/person-form';

export default function EditPersonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const person = useCare((s) => s.people.find((p) => p.id === id));
  const updatePerson = useCare((s) => s.updatePerson);
  const removePerson = useCare((s) => s.removePerson);

  if (!person) {
    return (
      <Screen>
        <Text variant="body" tone="secondary">
          This person was removed.
        </Text>
      </Screen>
    );
  }

  return (
    <Screen>
      <PersonForm
        initial={person}
        submitLabel="Save changes"
        onSubmit={(value) => {
          updatePerson(person.id, value);
          router.back();
        }}
      />
      <Button
        title={`Remove ${person.name}`}
        kind="danger"
        icon="trash-outline"
        onPress={async () => {
          const ok = await confirm(
            `Remove ${person.name}?`,
            'Their medicines and dose history will be deleted.',
            'Remove',
            true,
          );
          if (ok) {
            removePerson(person.id);
            router.dismissAll();
          }
        }}
      />
    </Screen>
  );
}
