import { router, useLocalSearchParams } from 'expo-router';

import { shortName } from '@/lib/schedule';
import { useCare } from '@/store/care';
import { Screen, T } from '@/ui/components';
import { MedForm } from '@/ui/med-form';

export default function EditMedicineScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const med = useCare((s) => s.meds.find((m) => m.id === id));
  const updateMedication = useCare((s) => s.updateMedication);

  if (!med) {
    return (
      <Screen>
        <T variant="muted">This medicine was removed.</T>
      </Screen>
    );
  }

  return (
    <Screen>
      <T variant="heading">{shortName(med.name)}</T>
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
