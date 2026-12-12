/**
 * The app's records. Ids are UUIDs and every record carries timestamps so the same shapes can be
 * synced to a shared backend later without a migration.
 */

export interface Person {
  id: string;
  name: string;
  /** Free-text allergies, e.g. ["Penicillin", "Sulfa"]. Checked against every medicine. */
  allergies: string[];
  notes?: string;
  color: string;
  createdAt: string;
  updatedAt: string;
}

/** 0 = Sunday … 6 = Saturday, as in Date.getDay(). */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type Schedule =
  | {
      kind: 'scheduled';
      /** Local times as "HH:MM" (24-hour), sorted. */
      times: string[];
      /** Days the medicine is taken; empty means every day. */
      days: Weekday[];
    }
  | {
      kind: 'as-needed';
      /** Minimum hours between doses, if the instructions give one. */
      minHoursBetween?: number;
    };

export interface Supply {
  /** Units on hand (tablets, mL …), counted down as doses are given. */
  onHand: number;
  /** Warn when this many days or fewer are left. */
  warnDays: number;
}

export interface Medication {
  id: string;
  personId: string;
  /** What the caregiver sees, e.g. "atorvastatin 20 MG Oral Tablet [Lipitor]". */
  name: string;
  rxcui?: string;
  /** Key of the cached drug profile (RxCUI, or "custom:<name>" for typed-in items). */
  profileKey: string;
  /** How much per dose, as written: "1 tablet", "5 mL". */
  doseAmount: string;
  /** Units per dose used for refill counting, read from doseAmount when it starts with a number. */
  doseUnits?: number;
  instructions?: string;
  schedule: Schedule;
  supply?: Supply;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export type DoseStatus = 'given' | 'skipped';

export interface DoseLog {
  id: string;
  medId: string;
  personId: string;
  /** Set for scheduled doses: "<medId>|<YYYY-MM-DD>|<HH:MM>". */
  slotKey?: string;
  status: DoseStatus;
  /** When it was given or skipped (ISO time). */
  at: string;
  /** Who recorded it. */
  by: string;
  note?: string;
}

/** "system" follows the phone or computer's light/dark setting. */
export type AppearanceSetting = 'system' | 'light' | 'dark';

export interface Settings {
  caregiverName: string;
  remindersEnabled: boolean;
  /** Missing in data saved before the setting existed, which means "system". */
  appearance?: AppearanceSetting;
}

/** Earthy, distinguishable person colours that hold up on both the light and dark palettes. */
export const PERSON_COLORS = ['#2E7D66', '#9A4E7A', '#C0602F', '#4A6FA0', '#A98222', '#5F7F33'];

/** RFC 4122 version 4 UUID. Not for security: ids only need to be unique on this device. */
export function newId(): string {
  const hex = '0123456789abcdef';
  let out = '';
  for (let i = 0; i < 36; i++) {
    if (i === 8 || i === 13 || i === 18 || i === 23) out += '-';
    else if (i === 14) out += '4';
    else if (i === 19) out += hex[8 + Math.floor(Math.random() * 4)];
    else out += hex[Math.floor(Math.random() * 16)];
  }
  return out;
}
