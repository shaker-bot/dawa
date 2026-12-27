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
      <Screen nav={{ title: 'Edit medicine', backHref: '/people', backLabel: 'People' }}>
        <Text variant="body" tone="secondary">
          This medicine was removed.
        </Text>
      </Screen>
    );
  }

  const name = shortName(med.name);
  return (
    <Screen nav={{ title: 'Edit medicine', backHref: `/med/${med.id}`, backLabel: name }}>
      <Text variant="heading">{name}</Text>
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
