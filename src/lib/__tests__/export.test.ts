import type { DoseLog, Medication, Person, Settings } from '../model';
import { describeSchedule } from '../schedule';
import {
  CARE_EXPORT_FORMAT,
  CARE_EXPORT_VERSION,
  buildCareExport,
  careExportFilename,
  scheduledParts,
  serializeCareExport,
} from '../export';

const settings: Settings = { caregiverName: 'Sam', remindersEnabled: true, appearance: 'dark' };

function person(overrides: Partial<Person> = {}): Person {
  return {
    id: 'p1',
    name: 'Mom',
    allergies: ['Penicillin'],
    color: '#2E7D66',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-02-01T00:00:00.000Z',
    ...overrides,
  };
}

function med(overrides: Partial<Medication> = {}): Medication {
  return {
    id: 'm1',
    personId: 'p1',
    name: 'atorvastatin 20 MG Oral Tablet [Lipitor]',
    rxcui: '617318',
    profileKey: '617318',
    doseAmount: '1 tablet',
    doseUnits: 1,
    instructions: 'With food',
    schedule: { kind: 'scheduled', times: ['08:00'], days: [] },
    supply: { onHand: 10, warnDays: 7 },
    active: true,
    createdAt: '2026-01-02T00:00:00.000Z',
    updatedAt: '2026-02-02T00:00:00.000Z',
    ...overrides,
  };
}

function log(overrides: Partial<DoseLog> = {}): DoseLog {
  return {
    id: 'l1',
    medId: 'm1',
    personId: 'p1',
    slotKey: 'm1|2026-12-12|08:00',
    status: 'given',
    at: '2026-12-12T13:05:00.000Z',
    by: 'Sam',
    ...overrides,
  };
}

describe('buildCareExport', () => {
  it("nests each person, their medicines and that medicine's doses in time order", () => {
    const doc = buildCareExport({
      people: [person(), person({ id: 'p2', name: 'Dad', allergies: [], notes: 'Takes with breakfast' })],
      meds: [
        med(),
        med({
          id: 'm2',
          personId: 'p2',
          name: 'ibuprofen 200 MG Oral Tablet',
          rxcui: '310965',
          profileKey: '310965',
          schedule: { kind: 'as-needed', minHoursBetween: 6 },
          supply: undefined,
          instructions: undefined,
          active: false,
        }),
      ],
      logs: [
        log({ id: 'later', at: '2026-12-13T13:05:00.000Z', slotKey: 'm1|2026-12-13|08:00' }),
        log({ id: 'earlier', at: '2026-12-12T13:05:00.000Z' }),
        log({
          id: 'prn',
          medId: 'm2',
          personId: 'p2',
          slotKey: undefined,
          status: 'skipped',
          at: '2026-12-12T18:00:00.000Z',
          note: 'Stomach ache',
        }),
      ],
      settings,
      account: { id: 'user_1', email: 'sam@example.com', name: 'Sam Lee' },
      exportedAt: '2026-12-13T20:04:00.000Z',
    });

    expect(doc.format).toBe(CARE_EXPORT_FORMAT);
    expect(doc.version).toBe(CARE_EXPORT_VERSION);
    expect(doc.exportedAt).toBe('2026-12-13T20:04:00.000Z');
    expect(doc.about).toContain('scheduledDate');
    expect(doc.account).toEqual({ id: 'user_1', email: 'sam@example.com', name: 'Sam Lee' });
    expect(doc.caregiverName).toBe('Sam');
    expect(doc.remindersEnabled).toBe(true);
    expect(doc.appearance).toBe('dark');
    expect(doc.people.map((p) => p.name)).toEqual(['Mom', 'Dad']);

    const mom = doc.people[0];
    expect(mom?.allergies).toEqual(['Penicillin']);
    expect(mom?.notes).toBeUndefined();
    expect(mom?.medicines).toHaveLength(1);
    const lipitor = mom?.medicines[0];
    expect(lipitor?.dose).toBe('1 tablet');
    expect(lipitor?.rxcui).toBe('617318');
    expect(lipitor?.scheduleText).toBe(describeSchedule({ kind: 'scheduled', times: ['08:00'], days: [] }));
    expect(lipitor?.doses.map((d) => d.id)).toEqual(['earlier', 'later']);
    expect(lipitor?.doses[0]).toMatchObject({ scheduledDate: '2026-12-12', scheduledTime: '08:00', by: 'Sam' });

    const dad = doc.people[1];
    expect(dad?.notes).toBe('Takes with breakfast');
    const ibuprofen = dad?.medicines[0];
    expect(ibuprofen?.active).toBe(false);
    expect(ibuprofen?.supply).toBeUndefined();
    expect(ibuprofen?.schedule).toEqual({ kind: 'as-needed', minHoursBetween: 6 });
    expect(ibuprofen?.doses[0]).toEqual({
      id: 'prn',
      status: 'skipped',
      at: '2026-12-12T18:00:00.000Z',
      by: 'Sam',
      note: 'Stomach ache',
    });
    expect(doc.medicinesWithoutPerson).toBeUndefined();
    expect(doc.dosesWithoutMedicine).toBeUndefined();
  });

  it('leaves out the account when nobody is signed in, and treats a missing appearance as system', () => {
    const doc = buildCareExport({
      people: [],
      meds: [],
      logs: [],
      settings: { caregiverName: '', remindersEnabled: false },
      exportedAt: '2026-12-13T00:00:00.000Z',
    });
    expect(doc.account).toBeUndefined();
    expect(doc.appearance).toBe('system');
    expect(doc.people).toEqual([]);
  });

  it('keeps a medicine or dose whose person or medicine is gone, and drops the cache key', () => {
    const doc = buildCareExport({
      people: [person()],
      meds: [med(), med({ id: 'orphan-med', personId: 'missing', profileKey: 'custom:Vitamin D', rxcui: undefined })],
      logs: [log({ id: 'orphan-dose', medId: 'gone', personId: 'p1', slotKey: 'not-a-slot' })],
      settings,
      exportedAt: '2026-12-13T00:00:00.000Z',
    });
    expect(doc.people[0]?.medicines.map((m) => m.id)).toEqual(['m1']);
    expect(doc.medicinesWithoutPerson?.map((m) => m.id)).toEqual(['orphan-med']);
    expect(doc.medicinesWithoutPerson?.[0]).not.toHaveProperty('profileKey');
    expect(doc.dosesWithoutMedicine).toEqual([
      {
        id: 'orphan-dose',
        status: 'given',
        at: '2026-12-12T13:05:00.000Z',
        by: 'Sam',
        medId: 'gone',
        personId: 'p1',
      },
    ]);
  });

  it('copies lists so a later edit of the live records does not change the export', () => {
    const allergies = ['Penicillin'];
    const times = ['08:00'];
    const doc = buildCareExport({
      people: [person({ allergies })],
      meds: [med({ schedule: { kind: 'scheduled', times, days: [1] } })],
      logs: [],
      settings,
      exportedAt: '2026-12-13T00:00:00.000Z',
    });
    allergies.push('Sulfa');
    times.push('20:00');
    expect(doc.people[0]?.allergies).toEqual(['Penicillin']);
    expect(doc.people[0]?.medicines[0]?.schedule).toEqual({ kind: 'scheduled', times: ['08:00'], days: [1] });
  });

  it('serializes as pretty-printed JSON another system can parse', () => {
    const doc = buildCareExport({
      people: [person()],
      meds: [med()],
      logs: [log()],
      settings,
      exportedAt: '2026-12-13T20:04:00.000Z',
    });
    const text = serializeCareExport(doc);
    expect(text.endsWith('\n')).toBe(true);
    expect(text).toContain('\n  "format": "dawa.care-export"');
    expect(JSON.parse(text)).toEqual(doc);
  });
});

describe('scheduledParts', () => {
  it('reads the date and time from a slot key and ignores anything else', () => {
    expect(scheduledParts('m1|2026-12-12|08:00')).toEqual({ date: '2026-12-12', time: '08:00' });
    expect(scheduledParts(undefined)).toBeUndefined();
    expect(scheduledParts('not-a-slot')).toBeUndefined();
    expect(scheduledParts('m1|12/12/2026|8am')).toBeUndefined();
  });
});

describe('careExportFilename', () => {
  const at = new Date(2026, 11, 13, 15, 4, 0);

  it('uses the local date and a safe form of the name', () => {
    expect(careExportFilename(at, 'Sam Lee')).toBe('dawa-sam-lee-2026-12-13.json');
    expect(careExportFilename(at, 'José')).toBe('dawa-jose-2026-12-13.json');
    expect(careExportFilename(at, '  ')).toBe('dawa-export-2026-12-13.json');
    expect(careExportFilename(at)).toBe('dawa-export-2026-12-13.json');
  });
});
