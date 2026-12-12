import { router } from 'expo-router';

import { useCare } from '@/store/care';
import { Screen } from '@/ui/components';
import { PersonForm } from '@/ui/person-form';

export default function NewPersonScreen() {
  const addPerson = useCare((s) => s.addPerson);
  return (
    <Screen>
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
