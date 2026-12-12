import type { DoseLog, Medication, Person } from '../model';
import {
  asNeededStatus,
  daysOfSupply,
  describeSchedule,
  formatTime,
  logsBySlot,
  needsRefill,
  parseDoseUnits,
  parseTime,
  reminderGroups,
  shortName,
  slotKey,
  slotsForDay,
  slotState,
} from '../schedule';

function med(overrides: Partial<Medication> = {}): Medication {
  return {
    id: 'm1',
    personId: 'p1',
    name: 'atorvastatin 20 MG Oral Tablet [Lipitor]',
    profileKey: '617318',
    doseAmount: '1 tablet',
    doseUnits: 1,
    schedule: { kind: 'scheduled', times: ['08:00', '20:00'], days: [] },
    active: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

const person: Person = {
  id: 'p1',
  name: 'Mom',
  allergies: [],
  color: '#000',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('times', () => {
  it.each([
    ['8', '08:00'],
    ['8:30', '08:30'],
    ['0830', '08:30'],
    ['20:15', '20:15'],
    ['8pm', '20:00'],
    ['8:30 a.m.', '08:30'],
    ['12am', '00:00'],
    ['12 pm', '12:00'],
  ])('parses %s', (input, expected) => {
    expect(parseTime(input)).toBe(expected);
  });

  it.each(['25:00', '13pm', '8:75', 'noon', ''])('rejects %s', (input) => {
    expect(parseTime(input)).toBeNull();
  });

  it('formats 12-hour times', () => {
    expect(formatTime('00:05')).toBe('12:05 AM');
    expect(formatTime('12:00')).toBe('12:00 PM');
    expect(formatTime('20:15')).toBe('8:15 PM');
  });
});

describe('describeSchedule', () => {
  it('describes daily, weekly and as-needed schedules', () => {
    expect(describeSchedule({ kind: 'scheduled', times: ['08:00', '20:00'], days: [] })).toBe(
      '8:00 AM, 8:00 PM · every day',
    );
    expect(describeSchedule({ kind: 'scheduled', times: ['09:00'], days: [5, 1, 3] })).toBe('9:00 AM · Mon, Wed, Fri');
    expect(describeSchedule({ kind: 'as-needed', minHoursBetween: 6 })).toBe('As needed · at least 6 hours apart');
  });
});

describe('parseDoseUnits', () => {
  it.each([
    ['1 tablet', 1],
    ['2 capsules', 2],
    ['1/2 tablet', 0.5],
    ['1 1/2 tablets', 1.5],
    ['5 mL', 5],
    ['2.5 mL', 2.5],
  ])('reads %s', (input, expected) => {
    expect(parseDoseUnits(input)).toBe(expected);
  });

  it('returns undefined without a number', () => {
    expect(parseDoseUnits('a spoonful')).toBeUndefined();
  });
});

describe('daily slots', () => {
  const saturday = new Date(2026, 11, 12, 9, 0);

  it('lists active doses for the day in time order', () => {
    const slots = slotsForDay(
      [med(), med({ id: 'm2', schedule: { kind: 'scheduled', times: ['07:00'], days: [6] } })],
      saturday,
    );
    expect(slots.map((s) => `${s.medId}@${s.time}`)).toEqual(['m2@07:00', 'm1@08:00', 'm1@20:00']);
  });

  it('skips stopped medicines and other weekdays', () => {
    const slots = slotsForDay(
      [med({ active: false }), med({ id: 'm3', schedule: { kind: 'scheduled', times: ['07:00'], days: [1] } })],
      saturday,
    );
    expect(slots).toEqual([]);
  });

  it('moves from upcoming to due to late', () => {
    const [slot] = slotsForDay([med({ schedule: { kind: 'scheduled', times: ['08:00'], days: [] } })], saturday);
    expect(slotState(slot, undefined, new Date(2026, 11, 12, 7, 0))).toBe('upcoming');
    expect(slotState(slot, undefined, new Date(2026, 11, 12, 7, 45))).toBe('due');
    expect(slotState(slot, undefined, new Date(2026, 11, 12, 8, 59))).toBe('due');
    expect(slotState(slot, undefined, new Date(2026, 11, 12, 9, 1))).toBe('late');
  });

  it('uses the latest record for a slot', () => {
    const key = slotKey('m1', '2026-12-12', '08:00');
    const logs: DoseLog[] = [
      { id: 'a', medId: 'm1', personId: 'p1', slotKey: key, status: 'skipped', at: '2026-12-12T08:01:00.000Z', by: 'A' },
      { id: 'b', medId: 'm1', personId: 'p1', slotKey: key, status: 'given', at: '2026-12-12T08:05:00.000Z', by: 'B' },
    ];
    expect(logsBySlot(logs).get(key)?.id).toBe('b');
  });
});

describe('supply', () => {
  it('estimates days left from the schedule', () => {
    const m = med({ supply: { onHand: 30, warnDays: 7 } });
    expect(daysOfSupply(m)).toBe(15);
    expect(needsRefill(m)).toBe(false);
    expect(needsRefill(med({ supply: { onHand: 10, warnDays: 7 } }))).toBe(true);
  });

  it('accounts for weekly schedules', () => {
    const m = med({ schedule: { kind: 'scheduled', times: ['08:00'], days: [1] }, supply: { onHand: 4, warnDays: 7 } });
    expect(daysOfSupply(m)).toBe(28);
  });

  it('cannot estimate as-needed medicines', () => {
    expect(daysOfSupply(med({ schedule: { kind: 'as-needed' }, supply: { onHand: 10, warnDays: 7 } }))).toBeUndefined();
  });
});

describe('asNeededStatus', () => {
  it('gives the next allowed time', () => {
    const m = med({ schedule: { kind: 'as-needed', minHoursBetween: 6 } });
    const now = new Date('2026-12-12T12:00:00.000Z');
    const logs: DoseLog[] = [
      { id: 'a', medId: 'm1', personId: 'p1', status: 'given', at: '2026-12-12T10:00:00.000Z', by: 'A' },
    ];
    expect(asNeededStatus(m, logs, now).nextAllowedAt?.toISOString()).toBe('2026-12-12T16:00:00.000Z');
  });
});

describe('reminderGroups', () => {
  it('sends one daily reminder per time when every schedule is daily', () => {
    const groups = reminderGroups([med(), med({ id: 'm2', name: 'Vitamin D', doseAmount: '1 capsule', schedule: { kind: 'scheduled', times: ['08:00'], days: [] } })], [person]);
    expect(groups).toEqual([
      { time: '08:00', weekday: null, lines: ['Mom: Lipitor 20 mg (1 tablet)', 'Mom: Vitamin D (1 capsule)'] },
      { time: '20:00', weekday: null, lines: ['Mom: Lipitor 20 mg (1 tablet)'] },
    ]);
  });

  it('splits a time by weekday when one schedule is not daily', () => {
    const groups = reminderGroups(
      [
        med({ schedule: { kind: 'scheduled', times: ['08:00'], days: [] } }),
        med({ id: 'm2', name: 'Methotrexate', schedule: { kind: 'scheduled', times: ['08:00'], days: [1] } }),
      ],
      [person],
    );
    expect(groups).toHaveLength(7);
    const monday = groups.find((g) => g.weekday === 2);
    expect(monday?.lines).toHaveLength(2);
    expect(groups.find((g) => g.weekday === 1)?.lines).toHaveLength(1);
  });
});

describe('shortName', () => {
  it.each([
    ['atorvastatin 20 MG Oral Tablet [Lipitor]', 'Lipitor 20 mg'],
    ['warfarin sodium 5 MG Oral Tablet', 'Warfarin sodium 5 mg'],
    ['hydrochlorothiazide 12.5 MG / lisinopril 10 MG Oral Tablet', 'Hydrochlorothiazide 12.5 mg / lisinopril 10 mg'],
    ['aspirin 81 MG Delayed Release Oral Tablet', 'Aspirin 81 mg'],
    ['lisinopril', 'lisinopril'],
    ['Fish oil', 'Fish oil'],
  ])('%s → %s', (input, expected) => {
    expect(shortName(input)).toBe(expected);
  });
});
