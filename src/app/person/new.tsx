import { router } from 'expo-router';

import { useCare } from '@/store/care';
import { Screen } from '@/ui/kit';
import { PersonForm } from '@/ui/person-form';

export default function NewPersonScreen() {
  const addPerson = useCare((s) => s.addPerson);
  return (
    <Screen nav={{ title: 'Add a person', backHref: '/people', backLabel: 'People' }}>
      <PersonForm
        submitLabel="Save"
        onSubmit={(value) => {
          const person = addPerson(value);
          router.replace(`/person/${person.id}`);
        }}
      />
    </Screen>
  );
}
