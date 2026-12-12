import type { DoseLog, Medication, Person, Schedule, Weekday } from './model';

export const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

/** A dose is "due" from 30 minutes before its time and "late" from 60 minutes after. */
export const DUE_BEFORE_MIN = 30;
export const LATE_AFTER_MIN = 60;

export function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** Local calendar date as YYYY-MM-DD. */
export function dateKey(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/**
 * Reads a time the way people type it: "8", "8:30", "0830", "20:15", "8pm", "8:30 am".
 * Returns "HH:MM" (24-hour) or null.
 */
export function parseTime(input: string): string | null {
  const s = input.trim().toLowerCase().replace(/\./g, '');
  const m = /^(\d{1,2})(?::?(\d{2}))?\s*(am|pm|a|p)?$/.exec(s);
  if (!m) return null;
  let hour = Number(m[1]);
  const minute = m[2] ? Number(m[2]) : 0;
  const meridiem = m[3];
  if (minute > 59) return null;
  if (meridiem) {
    if (hour < 1 || hour > 12) return null;
    if (meridiem.startsWith('p') && hour !== 12) hour += 12;
    if (meridiem.startsWith('a') && hour === 12) hour = 0;
  } else if (hour > 23) {
    return null;
  }
  return `${pad2(hour)}:${pad2(minute)}`;
}

/** "20:15" → "8:15 PM". */
export function formatTime(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const suffix = h < 12 ? 'AM' : 'PM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${pad2(m)} ${suffix}`;
}

export function formatClock(d: Date): string {
  return formatTime(`${pad2(d.getHours())}:${pad2(d.getMinutes())}`);
}

export function sortTimes(times: string[]): string[] {
  return [...new Set(times)].sort();
}

/** "8:00 AM, 8:00 PM · every day" / "9:00 AM · Mon, Wed, Fri" / "As needed · at least 6 hours apart". */
export function describeSchedule(schedule: Schedule): string {
  if (schedule.kind === 'as-needed') {
    return schedule.minHoursBetween
      ? `As needed · at least ${schedule.minHoursBetween} hours apart`
      : 'As needed';
  }
  const times = schedule.times.map(formatTime).join(', ') || 'No times set';
  const days =
    schedule.days.length === 0 || schedule.days.length === 7
      ? 'every day'
      : [...schedule.days].sort().map((d) => WEEKDAY_SHORT[d]).join(', ');
  return `${times} · ${days}`;
}

/** Reads the number at the start of a dose ("2 tablets" → 2, "1/2 tablet" → 0.5, "5 mL" → 5). */
export function parseDoseUnits(doseAmount: string): number | undefined {
  const s = doseAmount.trim();
  const fraction = /^(\d+)\s*\/\s*(\d+)/.exec(s);
  if (fraction && Number(fraction[2]) > 0) return Number(fraction[1]) / Number(fraction[2]);
  const mixed = /^(\d+)\s+(\d+)\s*\/\s*(\d+)/.exec(s);
  if (mixed && Number(mixed[3]) > 0) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
  const num = /^(\d+(?:\.\d+)?)/.exec(s);
  return num ? Number(num[1]) : undefined;
}

export function takesOn(schedule: Schedule, day: Weekday): boolean {
  return schedule.kind === 'scheduled' && (schedule.days.length === 0 || schedule.days.includes(day));
}

export interface DoseSlot {
  key: string;
  medId: string;
  personId: string;
  date: string;
  time: string;
  at: Date;
}

export function slotKey(medId: string, date: string, time: string): string {
  return `${medId}|${date}|${time}`;
}

/** Scheduled doses for one calendar day, in time order. */
export function slotsForDay(meds: Medication[], day: Date): DoseSlot[] {
  const date = dateKey(day);
  const weekday = day.getDay() as Weekday;
  const slots: DoseSlot[] = [];
  for (const med of meds) {
    if (!med.active || !takesOn(med.schedule, weekday) || med.schedule.kind !== 'scheduled') continue;
    for (const time of med.schedule.times) {
      const [h, m] = time.split(':').map(Number);
      const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
      slots.push({ key: slotKey(med.id, date, time), medId: med.id, personId: med.personId, date, time, at });
    }
  }
  return slots.sort((a, b) => a.at.getTime() - b.at.getTime() || a.medId.localeCompare(b.medId));
}

export type SlotState = 'given' | 'skipped' | 'upcoming' | 'due' | 'late';

export function slotState(slot: DoseSlot, log: DoseLog | undefined, now: Date): SlotState {
  if (log) return log.status;
  const diffMin = (now.getTime() - slot.at.getTime()) / 60000;
  if (diffMin > LATE_AFTER_MIN) return 'late';
  if (diffMin >= -DUE_BEFORE_MIN) return 'due';
  return 'upcoming';
}

/** The latest record for each scheduled slot. */
export function logsBySlot(logs: DoseLog[]): Map<string, DoseLog> {
  const map = new Map<string, DoseLog>();
  for (const log of logs) {
    if (!log.slotKey) continue;
    const existing = map.get(log.slotKey);
    if (!existing || existing.at < log.at) map.set(log.slotKey, log);
  }
  return map;
}

/** Average units used per day on the current schedule, or undefined if it cannot be known. */
export function unitsPerDay(med: Medication): number | undefined {
  if (med.schedule.kind !== 'scheduled' || !med.doseUnits) return undefined;
  const daysPerWeek = med.schedule.days.length === 0 ? 7 : med.schedule.days.length;
  return (med.schedule.times.length * med.doseUnits * daysPerWeek) / 7;
}

/** Whole days of supply left, or undefined when the supply is not tracked. */
export function daysOfSupply(med: Medication): number | undefined {
  if (!med.supply) return undefined;
  const perDay = unitsPerDay(med);
  if (!perDay) return undefined;
  return Math.floor(med.supply.onHand / perDay);
}

export function needsRefill(med: Medication): boolean {
  const days = daysOfSupply(med);
  return days !== undefined && med.supply !== undefined && days <= med.supply.warnDays;
}

/** For as-needed medicines: the last dose given, and when the next one is allowed. */
export function asNeededStatus(
  med: Medication,
  logs: DoseLog[],
  now: Date,
): { last?: DoseLog; nextAllowedAt?: Date; givenToday: number } {
  const given = logs.filter((l) => l.medId === med.id && l.status === 'given').sort((a, b) => (a.at < b.at ? 1 : -1));
  const last = given[0];
  const today = dateKey(now);
  const givenToday = given.filter((l) => dateKey(new Date(l.at)) === today).length;
  let nextAllowedAt: Date | undefined;
  if (last && med.schedule.kind === 'as-needed' && med.schedule.minHoursBetween) {
    const next = new Date(new Date(last.at).getTime() + med.schedule.minHoursBetween * 3600000);
    if (next > now) nextAllowedAt = next;
  }
  return { last, nextAllowedAt, givenToday };
}

export interface ReminderGroup {
  /** "HH:MM" */
  time: string;
  /** 1 (Sunday) … 7 (Saturday), as expo-notifications expects, or null for every day. */
  weekday: number | null;
  lines: string[];
}

/**
 * Groups doses into one reminder per time (and per weekday where schedules differ by day), so a
 * household with many medicines stays well under the 64 pending notifications iOS allows.
 */
export function reminderGroups(meds: Medication[], people: Person[]): ReminderGroup[] {
  const personName = new Map(people.map((p) => [p.id, p.name]));
  const active = meds.filter((m) => m.active && m.schedule.kind === 'scheduled');
  const times = sortTimes(active.flatMap((m) => (m.schedule.kind === 'scheduled' ? m.schedule.times : [])));
  const groups: ReminderGroup[] = [];

  const line = (m: Medication) => `${personName.get(m.personId) ?? 'Someone'}: ${shortName(m.name)} (${m.doseAmount})`;

  for (const time of times) {
    const atTime = active.filter((m) => m.schedule.kind === 'scheduled' && m.schedule.times.includes(time));
    const everyDay = atTime.every((m) => m.schedule.kind === 'scheduled' && (m.schedule.days.length === 0 || m.schedule.days.length === 7));
    if (everyDay) {
      groups.push({ time, weekday: null, lines: atTime.map(line) });
      continue;
    }
    for (let i = 0; i < 7; i++) {
      const onDay = atTime.filter((m) => takesOn(m.schedule, i as Weekday));
      if (onDay.length > 0) groups.push({ time, weekday: i + 1, lines: onDay.map(line) });
    }
  }
  return groups;
}

/**
 * A name short enough for lists: "atorvastatin 20 MG Oral Tablet [Lipitor]" → "Lipitor 20 mg".
 * Ingredient, brand and typed-in names are returned as they are.
 */
export function shortName(name: string): string {
  const brand = /\[([^\]]+)\]\s*$/.exec(name);
  const strength = /(\d+(?:\.\d+)?\s*(?:MG|MCG|G|ML|UNT|%)(?:\/ML)?)/i.exec(name);
  if (brand) return strength ? `${brand[1]} ${readableUnits(strength[1])}` : brand[1];
  // A generic product: keep the ingredients and strengths, drop the dose form
  // ("warfarin sodium 5 MG Oral Tablet" → "Warfarin sodium 5 mg").
  const generic = /^(.*\d(?:\.\d+)?\s*(?:MG|MCG|ML|UNT|%)(?:\/(?:ML|ACTUAT|HR))?)\s+[A-Z][a-z]/.exec(name);
  if (generic) {
    const short = readableUnits(generic[1]);
    return short.charAt(0).toUpperCase() + short.slice(1);
  }
  return name;
}

/** RxNorm writes units in capitals ("20 MG", "5 MG/ML"); labels and people write "20 mg", "5 mg/mL". */
export function readableUnits(text: string): string {
  return text.replace(/\b(MCG|MG|ML|UNT|HR|ACTUAT)\b/g, (u) => ({ MCG: 'mcg', MG: 'mg', ML: 'mL', UNT: 'units', HR: 'hr', ACTUAT: 'puff' })[u] ?? u);
}

const WEEKDAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTH_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** "Saturday, December 12" */
export function formatDateLong(d: Date): string {
  return `${WEEKDAY_LONG[d.getDay()]}, ${MONTH_LONG[d.getMonth()]} ${d.getDate()}`;
}

/** "Today 8:05 AM", "Yesterday 9:00 PM" or "Dec 3, 9:00 PM". */
export function formatWhen(iso: string, now = new Date()): string {
  const d = new Date(iso);
  const time = formatClock(d);
  if (dateKey(d) === dateKey(now)) return `Today ${time}`;
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (dateKey(d) === dateKey(yesterday)) return `Yesterday ${time}`;
  return `${MONTH_LONG[d.getMonth()].slice(0, 3)} ${d.getDate()}, ${time}`;
}
