/**
 * A portable copy of one account's records. The file is pretty-printed JSON with a version and a
 * short description, so a person can read it and another system can import it.
 *
 * Version 1 nests each person's medicines, and each medicine's doses, instead of the flat lists
 * the app keeps internally. Times named `at`, `createdAt`, `updatedAt` and `exportedAt` are ISO
 * 8601 UTC. A scheduled dose also has `scheduledDate` (local YYYY-MM-DD) and `scheduledTime`
 * (local 24-hour HH:MM). `schedule.days` is 0 (Sunday) through 6 (Saturday); an empty list means
 * every day.
 */
import type { AppearanceSetting, DoseLog, DoseStatus, Medication, Person, Schedule, Settings, Supply } from './model';
import { describeSchedule } from './schedule';

export const CARE_EXPORT_FORMAT = 'dawa.care-export';
export const CARE_EXPORT_VERSION = 1;

const ABOUT =
  'People, their medicines, and the doses recorded for each medicine, exported from Dawa. ' +
  'at, createdAt, updatedAt and exportedAt are ISO 8601 times in UTC. ' +
  'A scheduled dose has scheduledDate (local calendar date, YYYY-MM-DD) and scheduledTime (local 24-hour HH:MM); a dose without them was taken as needed. ' +
  'schedule.days uses 0 for Sunday through 6 for Saturday, and an empty list means every day. ' +
  'scheduleText is the same schedule in words. status is "given" or "skipped". ' +
  'rxcui is the RxNorm id when the medicine was chosen from that list.';

export interface CareExportAccount {
  id: string;
  email: string;
  name: string;
}

export interface CareExportDose {
  id: string;
  status: DoseStatus;
  at: string;
  by: string;
  note?: string;
  scheduledDate?: string;
  scheduledTime?: string;
}

export interface CareExportMedicine {
  id: string;
  name: string;
  rxcui?: string;
  dose: string;
  doseUnits?: number;
  instructions?: string;
  schedule: Schedule;
  scheduleText: string;
  supply?: Supply;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  doses: CareExportDose[];
}

export interface CareExportPerson {
  id: string;
  name: string;
  allergies: string[];
  notes?: string;
  color: string;
  createdAt: string;
  updatedAt: string;
  medicines: CareExportMedicine[];
}

export interface CareExport {
  format: typeof CARE_EXPORT_FORMAT;
  version: typeof CARE_EXPORT_VERSION;
  exportedAt: string;
  about: string;
  account?: CareExportAccount;
  caregiverName: string;
  remindersEnabled: boolean;
  appearance: AppearanceSetting;
  people: CareExportPerson[];
  /** Medicines whose person is no longer in the list. Omitted when there are none. */
  medicinesWithoutPerson?: CareExportMedicine[];
  /** Doses whose medicine is no longer in the list. Omitted when there are none. */
  dosesWithoutMedicine?: (CareExportDose & { medId: string; personId: string })[];
}

export interface CareExportInput {
  people: Person[];
  meds: Medication[];
  logs: DoseLog[];
  settings: Settings;
  account?: CareExportAccount;
  /** ISO time written into the file. Defaults to now. */
  exportedAt?: string;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:\d{2}$/;

/** The local date and time encoded in a scheduled dose's slot key, or undefined when it is not one. */
export function scheduledParts(slotKey: string | undefined): { date: string; time: string } | undefined {
  if (!slotKey) return undefined;
  const parts = slotKey.split('|');
  if (parts.length !== 3) return undefined;
  const date = parts[1];
  const time = parts[2];
  if (!date || !time || !DATE.test(date) || !TIME.test(time)) return undefined;
  return { date, time };
}

function byRecordedAt(a: DoseLog, b: DoseLog): number {
  if (a.at !== b.at) return a.at < b.at ? -1 : 1;
  if (a.id !== b.id) return a.id < b.id ? -1 : 1;
  return 0;
}

function toDose(log: DoseLog): CareExportDose {
  const dose: CareExportDose = { id: log.id, status: log.status, at: log.at, by: log.by };
  if (log.note) dose.note = log.note;
  const scheduled = scheduledParts(log.slotKey);
  if (scheduled) {
    dose.scheduledDate = scheduled.date;
    dose.scheduledTime = scheduled.time;
  }
  return dose;
}

function copySchedule(schedule: Schedule): Schedule {
  if (schedule.kind === 'as-needed') {
    return schedule.minHoursBetween !== undefined
      ? { kind: 'as-needed', minHoursBetween: schedule.minHoursBetween }
      : { kind: 'as-needed' };
  }
  return { kind: 'scheduled', times: [...schedule.times], days: [...schedule.days] };
}

function toMedicine(med: Medication, doses: DoseLog[]): CareExportMedicine {
  const out: CareExportMedicine = {
    id: med.id,
    name: med.name,
    dose: med.doseAmount,
    schedule: copySchedule(med.schedule),
    scheduleText: describeSchedule(med.schedule),
    active: med.active,
    createdAt: med.createdAt,
    updatedAt: med.updatedAt,
    doses: [...doses].sort(byRecordedAt).map(toDose),
  };
  if (med.rxcui) out.rxcui = med.rxcui;
  if (med.doseUnits !== undefined) out.doseUnits = med.doseUnits;
  if (med.instructions) out.instructions = med.instructions;
  if (med.supply) out.supply = { onHand: med.supply.onHand, warnDays: med.supply.warnDays };
  return out;
}

function groupBy<T>(items: T[], key: (item: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const id = key(item);
    const list = map.get(id);
    if (list) list.push(item);
    else map.set(id, [item]);
  }
  return map;
}

/** Builds the export document from the records currently open for this account. */
export function buildCareExport(input: CareExportInput): CareExport {
  const medIds = new Set(input.meds.map((med) => med.id));
  const logsByMed = groupBy(
    input.logs.filter((log) => medIds.has(log.medId)),
    (log) => log.medId,
  );
  const medsByPerson = groupBy(input.meds, (med) => med.personId);
  const personIds = new Set(input.people.map((person) => person.id));

  const people: CareExportPerson[] = input.people.map((person) => {
    const out: CareExportPerson = {
      id: person.id,
      name: person.name,
      allergies: [...person.allergies],
      color: person.color,
      createdAt: person.createdAt,
      updatedAt: person.updatedAt,
      medicines: (medsByPerson.get(person.id) ?? []).map((med) => toMedicine(med, logsByMed.get(med.id) ?? [])),
    };
    if (person.notes) out.notes = person.notes;
    return out;
  });

  const medicinesWithoutPerson = input.meds
    .filter((med) => !personIds.has(med.personId))
    .map((med) => toMedicine(med, logsByMed.get(med.id) ?? []));

  const dosesWithoutMedicine = input.logs
    .filter((log) => !medIds.has(log.medId))
    .sort(byRecordedAt)
    .map((log) => ({ ...toDose(log), medId: log.medId, personId: log.personId }));

  const doc: CareExport = {
    format: CARE_EXPORT_FORMAT,
    version: CARE_EXPORT_VERSION,
    exportedAt: input.exportedAt ?? new Date().toISOString(),
    about: ABOUT,
    caregiverName: input.settings.caregiverName,
    remindersEnabled: input.settings.remindersEnabled,
    appearance: input.settings.appearance ?? 'system',
    people,
  };
  if (input.account) {
    doc.account = { id: input.account.id, email: input.account.email, name: input.account.name };
  }
  if (medicinesWithoutPerson.length > 0) doc.medicinesWithoutPerson = medicinesWithoutPerson;
  if (dosesWithoutMedicine.length > 0) doc.dosesWithoutMedicine = dosesWithoutMedicine;
  return doc;
}

/** Pretty-printed JSON, with a trailing newline, ready to save as a file. */
export function serializeCareExport(doc: CareExport): string {
  return `${JSON.stringify(doc, null, 2)}\n`;
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** A safe file name, using the device's local date and the person's name when it has one. */
export function careExportFilename(at: Date, label?: string): string {
  const day = `${at.getFullYear()}-${pad2(at.getMonth() + 1)}-${pad2(at.getDate())}`;
  const slug = label
    ?.normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return slug ? `dawa-${slug}-${day}.json` : `dawa-export-${day}.json`;
}
