import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';

import {
  type DoseLog,
  type DoseStatus,
  type Medication,
  newId,
  PERSON_COLORS,
  type Person,
  type Settings,
} from '@/lib/model';
import { parseDoseUnits } from '@/lib/schedule';
import type { CareApi, RemoteCare } from '@/lib/sync';

export type NewPerson = Pick<Person, 'name' | 'allergies' | 'notes'>;
export type NewMedication = Omit<Medication, 'id' | 'createdAt' | 'updatedAt' | 'active' | 'doseUnits'>;

interface CareState {
  people: Person[];
  meds: Medication[];
  logs: DoseLog[];
  settings: Settings;

  addPerson(input: NewPerson): Person;
  updatePerson(id: string, patch: Partial<NewPerson>): void;
  removePerson(id: string): void;

  addMedication(input: NewMedication): Medication;
  updateMedication(id: string, patch: Partial<NewMedication & { active: boolean }>): void;
  removeMedication(id: string): void;
  /** Adds units to the supply, e.g. after a refill. */
  restock(id: string, units: number): void;

  /** Records a dose. For a scheduled dose pass its slot key; one record is kept per slot. */
  recordDose(input: { medId: string; slotKey?: string; status: DoseStatus; note?: string }): DoseLog;
  undoDose(logId: string): void;

  updateSettings(patch: Partial<Settings>): void;
  eraseAll(): void;
}

const now = () => new Date().toISOString();

/** Dose records older than this are dropped to keep storage small. */
const LOG_RETENTION_DAYS = 400;

function supplyDelta(med: Medication, status: DoseStatus, sign: 1 | -1): Medication {
  if (status !== 'given' || !med.supply || !med.doseUnits) return med;
  const onHand = Math.max(0, med.supply.onHand + sign * med.doseUnits);
  return { ...med, supply: { ...med.supply, onHand } };
}

const CARE_KEY = 'dawa-care';

function emptyCare(): Pick<CareState, 'people' | 'meds' | 'logs' | 'settings'> {
  return { people: [], meds: [], logs: [], settings: { caregiverName: '', remindersEnabled: false, appearance: 'system' } };
}

/** Whose data is open: an account ID, '' for the unscoped copy, or null for nobody. */
let activeScope: string | null = null;
/** The server copy of the open account's data, when this build has an API. */
let activeApi: CareApi | null = null;

const keyFor = (name: string, scope: string) => (scope ? `${name}:${scope}` : name);
/** When the device copy last changed, to tell which of it and the server copy is newer. */
const savedAtKeyFor = (name: string, scope: string) => `${keyFor(name, scope)}:savedAt`;

/** Waits this long after a change before uploading, so a burst of edits is sent once. */
const UPLOAD_DELAY_MS = 1500;

async function readLocal(name: string, scope: string): Promise<string | null> {
  const own = await AsyncStorage.getItem(keyFor(name, scope));
  if (own !== null || !scope) return own;
  // Data saved before accounts existed goes to the first account that signs in on this device.
  const unscoped = await AsyncStorage.getItem(name);
  if (unscoped !== null) {
    await AsyncStorage.setItem(keyFor(name, scope), unscoped);
    await AsyncStorage.removeItem(name);
  }
  return unscoped;
}

let uploads: Promise<void> = Promise.resolve();
/** The latest device write, which an upload waits for so it sends what was just saved. */
let lastWrite: Promise<unknown> = Promise.resolve();
let pendingUpload: { timer: ReturnType<typeof setTimeout>; run: () => Promise<void> } | null = null;

/** Sends the device copy to the server. Uploads run one at a time, in order. */
function upload(name: string, scope: string, api: CareApi): Promise<void> {
  uploads = uploads.then(async () => {
    await lastWrite.catch(() => undefined);
    const [value, savedAt] = await Promise.all([
      AsyncStorage.getItem(keyFor(name, scope)),
      AsyncStorage.getItem(savedAtKeyFor(name, scope)),
    ]);
    if (value === null || savedAt === null) return;
    try {
      await api.put({ data: JSON.parse(value), savedAt });
    } catch {
      // Offline or the server is down. The device copy stays newer, so it is sent after the next
      // change or the next time this account is opened.
    }
  });
  return uploads;
}

function scheduleUpload(name: string, scope: string, api: CareApi) {
  if (pendingUpload) clearTimeout(pendingUpload.timer);
  const run = () => {
    pendingUpload = null;
    return upload(name, scope, api);
  };
  pendingUpload = { timer: setTimeout(run, UPLOAD_DELAY_MS), run };
}

/** Sends any change that is still waiting to be uploaded, e.g. before signing out. */
export async function flushCare(): Promise<void> {
  if (pendingUpload) {
    clearTimeout(pendingUpload.timer);
    await pendingUpload.run();
  } else {
    await uploads;
  }
}

/**
 * AsyncStorage under a key per account, inert while nobody is signed in. With an API, the newer of
 * the device copy and the server copy wins when an account is opened, and every change is uploaded
 * soon after it is made. The device copy keeps the app working offline.
 */
const scopedStorage: StateStorage = {
  async getItem(name) {
    const scope = activeScope;
    const api = activeApi;
    if (scope === null) return null;
    const local = await readLocal(name, scope);
    if (!api || !scope) return local;

    let remote: RemoteCare | null;
    try {
      remote = await api.get();
    } catch {
      return local;
    }
    // Another account was opened while this one loaded.
    if (activeScope !== scope) return null;

    const localSavedAt = await AsyncStorage.getItem(savedAtKeyFor(name, scope));
    if (remote && (local === null || localSavedAt === null || remote.savedAt > localSavedAt)) {
      const value = JSON.stringify(remote.data);
      await AsyncStorage.multiSet([
        [keyFor(name, scope), value],
        [savedAtKeyFor(name, scope), remote.savedAt],
      ]);
      return value;
    }
    if (local !== null && (!remote || (localSavedAt ?? '') > remote.savedAt)) {
      if (localSavedAt === null) await AsyncStorage.setItem(savedAtKeyFor(name, scope), new Date().toISOString());
      void upload(name, scope, api);
    }
    return local;
  },
  async setItem(name, value) {
    const scope = activeScope;
    if (scope === null) return;
    const write = AsyncStorage.multiSet([
      [keyFor(name, scope), value],
      [savedAtKeyFor(name, scope), new Date().toISOString()],
    ]);
    lastWrite = write;
    if (activeApi && scope) scheduleUpload(name, scope, activeApi);
    await write;
  },
  async removeItem(name) {
    if (activeScope !== null) await AsyncStorage.multiRemove([keyFor(name, activeScope), savedAtKeyFor(name, activeScope)]);
  },
};

export const useCare = create<CareState>()(
  persist(
    (set, get) => ({
      ...emptyCare(),

      addPerson(input) {
        const people = get().people;
        const person: Person = {
          id: newId(),
          name: input.name.trim(),
          allergies: input.allergies.map((a) => a.trim()).filter(Boolean),
          notes: input.notes?.trim() || undefined,
          color: PERSON_COLORS[people.length % PERSON_COLORS.length],
          createdAt: now(),
          updatedAt: now(),
        };
        set({ people: [...people, person] });
        return person;
      },

      updatePerson(id, patch) {
        set({
          people: get().people.map((p) =>
            p.id === id
              ? {
                  ...p,
                  ...patch,
                  name: patch.name?.trim() ?? p.name,
                  allergies: patch.allergies?.map((a) => a.trim()).filter(Boolean) ?? p.allergies,
                  updatedAt: now(),
                }
              : p,
          ),
        });
      },

      removePerson(id) {
        set({
          people: get().people.filter((p) => p.id !== id),
          meds: get().meds.filter((m) => m.personId !== id),
          logs: get().logs.filter((l) => l.personId !== id),
        });
      },

      addMedication(input) {
        const med: Medication = {
          ...input,
          id: newId(),
          doseUnits: parseDoseUnits(input.doseAmount),
          active: true,
          createdAt: now(),
          updatedAt: now(),
        };
        set({ meds: [...get().meds, med] });
        return med;
      },

      updateMedication(id, patch) {
        set({
          meds: get().meds.map((m) =>
            m.id === id
              ? {
                  ...m,
                  ...patch,
                  doseUnits: patch.doseAmount !== undefined ? parseDoseUnits(patch.doseAmount) : m.doseUnits,
                  updatedAt: now(),
                }
              : m,
          ),
        });
      },

      removeMedication(id) {
        set({ meds: get().meds.filter((m) => m.id !== id), logs: get().logs.filter((l) => l.medId !== id) });
      },

      restock(id, units) {
        set({
          meds: get().meds.map((m) =>
            m.id === id && m.supply
              ? { ...m, supply: { ...m.supply, onHand: m.supply.onHand + units }, updatedAt: now() }
              : m,
          ),
        });
      },

      recordDose({ medId, slotKey, status, note }) {
        const state = get();
        const med = state.meds.find((m) => m.id === medId);
        if (!med) throw new Error('Medicine not found');
        let meds = state.meds;
        let logs = state.logs;
        // Changing a slot from "given" to "skipped" (or back) replaces the record and fixes the count.
        const previous = slotKey ? logs.find((l) => l.slotKey === slotKey) : undefined;
        if (previous) {
          logs = logs.filter((l) => l.id !== previous.id);
          meds = meds.map((m) => (m.id === medId ? supplyDelta(m, previous.status, 1) : m));
        }
        const log: DoseLog = {
          id: newId(),
          medId,
          personId: med.personId,
          slotKey,
          status,
          at: now(),
          by: state.settings.caregiverName.trim() || 'Me',
          note: note?.trim() || undefined,
        };
        const cutoff = new Date(Date.now() - LOG_RETENTION_DAYS * 86400000).toISOString();
        set({
          logs: [...logs.filter((l) => l.at >= cutoff), log],
          meds: meds.map((m) => (m.id === medId ? supplyDelta(m, status, -1) : m)),
        });
        return log;
      },

      undoDose(logId) {
        const state = get();
        const log = state.logs.find((l) => l.id === logId);
        if (!log) return;
        set({
          logs: state.logs.filter((l) => l.id !== logId),
          meds: state.meds.map((m) => (m.id === log.medId ? supplyDelta(m, log.status, 1) : m)),
        });
      },

      updateSettings(patch) {
        set({ settings: { ...get().settings, ...patch } });
      },

      eraseAll() {
        set(emptyCare());
      },
    }),
    {
      name: CARE_KEY,
      version: 1,
      storage: createJSONStorage(() => scopedStorage),
      partialize: ({ people, meds, logs, settings }) => ({ people, meds, logs, settings }),
      // Nothing loads until openCareFor() says whose data to load.
      skipHydration: true,
    },
  ),
);

/**
 * Opens one account's data: people, medicines, dose history and settings. Each account has its
 * own saved copy on the device, so two people signing in on one phone never see each other's
 * lists. Pass '' when accounts are off (no WorkOS client ID): that uses the original unscoped copy.
 * With an API, the account's data is also kept on the server and follows it to other devices.
 */
export async function openCareFor(scope: string, api: CareApi | null = null): Promise<void> {
  closeCare();
  activeScope = scope;
  activeApi = scope ? api : null;
  await useCare.persist.rehydrate();
}

/** Clears the open account's data from memory. Its saved copy stays on the device. */
export function closeCare(): void {
  activeScope = null;
  activeApi = null;
  if (pendingUpload) {
    clearTimeout(pendingUpload.timer);
    pendingUpload = null;
  }
  // Nothing is written while no account is open, so this doesn't touch any saved copy.
  useCare.setState(emptyCare());
}

/** Removes an account's saved copy from this device, e.g. after the account is deleted. */
export async function forgetCareOnDevice(scope: string): Promise<void> {
  await AsyncStorage.multiRemove([keyFor(CARE_KEY, scope), savedAtKeyFor(CARE_KEY, scope)]);
}
