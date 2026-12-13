import { router, useLocalSearchParams } from 'expo-router';

import { shortName } from '@/lib/schedule';
import { useCare } from '@/store/care';
import { Screen, Text } from '@/ui/kit';
import { MedForm } from '@/ui/med-form';

export default function EditMedicineScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const med = useCare((s) => s.meds.find((m) => m.id === id));
  const updateMedication = useCare((s) => s.updateMedication);

  if (!med) {
    return (
      <Screen>
        <Text variant="body" tone="secondary">
          This medicine was removed.
        </Text>
      </Screen>
    );
  }

  return (
    <Screen>
      <Text variant="title">{shortName(med.name)}</Text>
      <MedForm
        initial={med}
        productName={med.name}
        submitLabel="Save changes"
        onSubmit={(value) => {
          updateMedication(med.id, value);
          router.back();
        }}
      />
    </Screen>
  );
}
