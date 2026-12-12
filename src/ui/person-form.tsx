import { useState } from 'react';
import { View } from 'react-native';

import type { Person } from '@/lib/model';
import type { NewPerson } from '@/store/care';

import { Button, Chip, Field, T } from './components';
import { space } from './theme';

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
    <View style={{ gap: space.lg }}>
      <Field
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
      <View style={{ gap: space.sm }}>
        <T variant="small" style={{ fontWeight: '600' }}>
          Allergies
        </T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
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
        </View>
        <Field
          label="Other allergies"
          placeholder="Type and press Add, separate with commas"
          value={allergyText}
          onChangeText={setAllergyText}
          onSubmitEditing={addTyped}
          hint="Each medicine is checked against these names and their drug classes."
        />
        {allergyText.trim() ? (
          <View style={{ alignItems: 'flex-start' }}>
            <Button title="Add" kind="secondary" compact onPress={addTyped} />
          </View>
        ) : null}
      </View>
      <Field label="Notes (optional)" placeholder="Pharmacy, doctor, conditions…" value={notes} onChangeText={setNotes} multiline />
      <Button title={submitLabel} onPress={submit} />
    </View>
  );
}
