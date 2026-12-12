import AsyncStorage from '@react-native-async-storage/async-storage';

import { closeCare, openCareFor, useCare } from '../care';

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

describe('data per account', () => {
  /** Lets the store's background save finish. */
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
  const names = () => useCare.getState().people.map((p) => p.name);

  beforeEach(async () => {
    closeCare();
    await AsyncStorage.clear();
  });

  afterAll(() => closeCare());

  it("keeps each account's people apart and brings them back on the next sign-in", async () => {
    await openCareFor('user_a');
    useCare.getState().addPerson({ name: 'Mom', allergies: [] });
    await settle();

    await openCareFor('user_b');
    expect(names()).toEqual([]);
    useCare.getState().addPerson({ name: 'Grandpa', allergies: [] });
    await settle();

    await openCareFor('user_a');
    expect(names()).toEqual(['Mom']);
    expect(await AsyncStorage.getAllKeys()).toEqual(expect.arrayContaining(['dawa-care:user_a', 'dawa-care:user_b']));
  });

  it('saves nothing while nobody is signed in', async () => {
    await openCareFor('user_a');
    useCare.getState().addPerson({ name: 'Mom', allergies: [] });
    await settle();

    closeCare();
    expect(names()).toEqual([]);
    useCare.getState().addPerson({ name: 'Stranger', allergies: [] });
    await settle();

    await openCareFor('user_a');
    expect(names()).toEqual(['Mom']);
  });

  it('gives data saved before accounts existed to the first account that signs in', async () => {
    await openCareFor('');
    useCare.getState().addPerson({ name: 'Dad', allergies: [] });
    await settle();
    expect(await AsyncStorage.getItem('dawa-care')).not.toBeNull();

    await openCareFor('user_a');
    expect(names()).toEqual(['Dad']);
    expect(await AsyncStorage.getItem('dawa-care')).toBeNull();

    await openCareFor('user_b');
    expect(names()).toEqual([]);
  });
});
