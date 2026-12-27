import { useState } from 'react';

import type { Person } from '@/lib/model';
import type { NewPerson } from '@/store/care';

import { Button, Card, Chip, FormActions, HStack, Text, TextField, VStack } from './kit';

const COMMON_ALLERGIES = ['Penicillin', 'Sulfa', 'Aspirin', 'NSAIDs', 'Codeine', 'Latex'];

export function PersonForm({
  initial,
  submitLabel,
  onSubmit,
}: {
  initial?: Person;
  submitLabel: string;
  onSubmit: (value: NewPerson) => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [allergies, setAllergies] = useState<string[]>(initial?.allergies ?? []);
  const [allergyText, setAllergyText] = useState('');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [error, setError] = useState<string>();

  const toggle = (a: string) =>
    setAllergies((list) => (list.some((x) => x.toLowerCase() === a.toLowerCase()) ? list.filter((x) => x.toLowerCase() !== a.toLowerCase()) : [...list, a]));

  const addTyped = () => {
    const parts = allergyText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    setAllergies((list) => [...list, ...parts.filter((p) => !list.some((x) => x.toLowerCase() === p.toLowerCase()))]);
    setAllergyText('');
  };

  const submit = () => {
    if (!name.trim()) {
      setError('Enter a name.');
      return;
    }
    const pending = allergyText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    onSubmit({ name, allergies: [...allergies, ...pending], notes });
  };

  return (
    <VStack gap="lg">
      <Card gap="lg">
        <TextField
          label="Name"
          placeholder="e.g. Mom, Grandpa Joe"
          value={name}
          onChangeText={(t) => {
            setName(t);
            setError(undefined);
          }}
          error={error}
          autoFocus={!initial}
          returnKeyType="next"
        />
        <VStack gap="sm">
          <Text variant="label" tone="default">
            Allergies
          </Text>
          <HStack gap="sm" wrap>
            {[...COMMON_ALLERGIES, ...allergies.filter((a) => !COMMON_ALLERGIES.some((c) => c.toLowerCase() === a.toLowerCase()))].map(
              (a) => (
                <Chip
                  key={a}
                  label={a}
                  selected={allergies.some((x) => x.toLowerCase() === a.toLowerCase())}
                  onPress={() => toggle(a)}
                />
              ),
            )}
          </HStack>
        </VStack>
        <TextField
          label="Other allergies"
          placeholder="Type and press Add, separate with commas"
          value={allergyText}
          onChangeText={setAllergyText}
          onSubmitEditing={addTyped}
          hint="Each medicine is checked against these names and their drug classes."
          accessory={allergyText.trim() ? <Button title="Add" kind="secondary" onPress={addTyped} /> : undefined}
        />
        <TextField label="Notes (optional)" placeholder="Pharmacy, doctor, conditions…" value={notes} onChangeText={setNotes} multiline />
      </Card>
      <FormActions>
        <Button title={submitLabel} onPress={submit} />
      </FormActions>
    </VStack>
  );
}
