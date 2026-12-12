import { useCare } from '../care';

const base = {
  name: 'atorvastatin 20 MG Oral Tablet [Lipitor]',
  rxcui: '617318',
  profileKey: '617318',
  doseAmount: '1 tablet',
  schedule: { kind: 'scheduled' as const, times: ['08:00'], days: [] },
};

beforeEach(() => useCare.getState().eraseAll());

describe('care store', () => {
  it('counts the supply down on given doses and back up on undo', () => {
    const { addPerson, addMedication, recordDose, undoDose } = useCare.getState();
    const person = addPerson({ name: 'Mom', allergies: [] });
    const med = addMedication({ ...base, personId: person.id, supply: { onHand: 10, warnDays: 7 } });
    expect(med.doseUnits).toBe(1);

    const log = recordDose({ medId: med.id, slotKey: `${med.id}|2026-12-12|08:00`, status: 'given' });
    expect(useCare.getState().meds[0].supply?.onHand).toBe(9);
    undoDose(log.id);
    expect(useCare.getState().meds[0].supply?.onHand).toBe(10);
  });

  it('keeps one record per slot and corrects the supply when it changes', () => {
    const { addPerson, addMedication, recordDose } = useCare.getState();
    const person = addPerson({ name: 'Dad', allergies: [] });
    const med = addMedication({ ...base, personId: person.id, supply: { onHand: 10, warnDays: 7 } });
    const slot = `${med.id}|2026-12-12|08:00`;

    recordDose({ medId: med.id, slotKey: slot, status: 'given' });
    recordDose({ medId: med.id, slotKey: slot, status: 'skipped' });
    const state = useCare.getState();
    expect(state.logs.filter((l) => l.slotKey === slot).map((l) => l.status)).toEqual(['skipped']);
    expect(state.meds[0].supply?.onHand).toBe(10);
  });

  it('records who gave the dose', () => {
    const { addPerson, addMedication, recordDose, updateSettings } = useCare.getState();
    updateSettings({ caregiverName: 'Sam' });
    const person = addPerson({ name: 'Mom', allergies: [] });
    const med = addMedication({ ...base, personId: person.id });
    expect(recordDose({ medId: med.id, status: 'given' }).by).toBe('Sam');
  });

  it("removes a person's medicines and history with them", () => {
    const { addPerson, addMedication, recordDose, removePerson } = useCare.getState();
    const mom = addPerson({ name: 'Mom', allergies: [' Penicillin ', ''] });
    const dad = addPerson({ name: 'Dad', allergies: [] });
    expect(mom.allergies).toEqual(['Penicillin']);
    expect(dad.color).not.toBe(mom.color);
    const med = addMedication({ ...base, personId: mom.id });
    addMedication({ ...base, personId: dad.id });
    recordDose({ medId: med.id, status: 'given' });

    removePerson(mom.id);
    const state = useCare.getState();
    expect(state.people.map((p) => p.name)).toEqual(['Dad']);
    expect(state.meds).toHaveLength(1);
    expect(state.logs).toHaveLength(0);
  });
});
