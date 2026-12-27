import { useState } from 'react';

import type { Medication, Schedule, Supply } from '@/lib/model';
import { parseDoseUnits } from '@/lib/schedule';

import { Button, Card, FormActions, HStack, Section, Text, TextField, VStack } from './kit';
import { ScheduleEditor, scheduleError } from './schedule-editor';

export interface MedFormValue {
  doseAmount: string;
  instructions?: string;
  schedule: Schedule;
  supply?: Supply;
}

/** A starting dose based on the product's form. */
export function defaultDose(productName: string): string {
  const n = productName.toLowerCase();
  if (/(oral solution|suspension|syrup|elixir|oral liquid)/.test(n)) return '5 mL';
  if (/capsule/.test(n)) return '1 capsule';
  if (/tablet|caplet/.test(n)) return '1 tablet';
  if (/patch/.test(n)) return '1 patch';
  if (/inhal/.test(n)) return '2 puffs';
  if (/drops?\b/.test(n)) return '1 drop';
  return '1 tablet';
}

export function MedForm({
  initial,
  productName,
  submitLabel,
  onSubmit,
}: {
  initial?: Medication;
  productName: string;
  submitLabel: string;
  onSubmit: (value: MedFormValue) => void;
}) {
  const [doseAmount, setDoseAmount] = useState(initial?.doseAmount ?? defaultDose(productName));
  const [instructions, setInstructions] = useState(initial?.instructions ?? '');
  const [schedule, setSchedule] = useState<Schedule>(
    initial?.schedule ?? { kind: 'scheduled', times: ['08:00'], days: [] },
  );
  const [onHand, setOnHand] = useState(initial?.supply ? String(initial.supply.onHand) : '');
  const [warnDays, setWarnDays] = useState(String(initial?.supply?.warnDays ?? 7));
  const [errors, setErrors] = useState<{ dose?: string; schedule?: string; supply?: string }>({});

  const submit = () => {
    const next: typeof errors = {};
    if (!doseAmount.trim()) next.dose = 'Enter how much is given, e.g. "1 tablet".';
    next.schedule = scheduleError(schedule);
    const supplyCount = onHand.trim() === '' ? undefined : Number(onHand);
    if (supplyCount !== undefined && (!Number.isFinite(supplyCount) || supplyCount < 0)) {
      next.supply = 'Enter a number, or leave blank.';
    }
    if (supplyCount !== undefined && parseDoseUnits(doseAmount) === undefined) {
      next.supply = 'To count down the supply, start the dose with a number, e.g. "1 tablet".';
    }
    setErrors(next);
    if (next.dose || next.schedule || next.supply) return;
    onSubmit({
      doseAmount: doseAmount.trim(),
      instructions: instructions.trim() || undefined,
      schedule,
      supply:
        supplyCount !== undefined ? { onHand: supplyCount, warnDays: Math.max(0, Number(warnDays) || 7) } : undefined,
    });
  };

  return (
    <VStack gap="lg">
      <Card gap="lg">
        <TextField
          label="Dose"
          hint="How much is given each time, as written on the bottle."
          value={doseAmount}
          onChangeText={setDoseAmount}
          error={errors.dose}
        />
        <TextField
          label="Instructions (optional)"
          placeholder="e.g. with food, at bedtime"
          value={instructions}
          onChangeText={setInstructions}
        />
      </Card>

      <Section title="When">
        <Card>
          <ScheduleEditor value={schedule} onChange={setSchedule} />
          {errors.schedule ? (
            <Text variant="bodySmall" tone="danger">
              {errors.schedule}
            </Text>
          ) : null}
        </Card>
      </Section>

      <Section title="Supply (optional)">
        <Card>
          <HStack gap="md" align="start">
            <TextField
              grow
              label="On hand"
              placeholder="e.g. 30"
              keyboardType="number-pad"
              value={onHand}
              onChangeText={setOnHand}
              error={errors.supply}
            />
            <TextField grow label="Warn when days left" keyboardType="number-pad" value={warnDays} onChangeText={setWarnDays} />
          </HStack>
          <Text variant="bodySmall">Dawa counts down the supply each time a dose is marked as given.</Text>
        </Card>
      </Section>

      <FormActions>
        <Button title={submitLabel} onPress={submit} />
      </FormActions>
    </VStack>
  );
}
