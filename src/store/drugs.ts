import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useMemo, useState } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { findInteractions, type Finding } from '@/lib/drugs/interactions';
import { buildDrugProfile, isStale } from '@/lib/drugs/profile';
import type { DrugProfile } from '@/lib/drugs/types';
import type { Medication, Person } from '@/lib/model';
import { shortName } from '@/lib/schedule';

interface DrugCacheState {
  profiles: Record<string, DrugProfile>;
  put(profile: DrugProfile): void;
  clear(): void;
}

/** Drug information is cached on the device so it works offline and the free APIs are called rarely. */
export const useDrugCache = create<DrugCacheState>()(
  persist(
    (set, get) => ({
      profiles: {},
      put(profile) {
        set({ profiles: { ...get().profiles, [profile.key]: profile } });
      },
      clear() {
        set({ profiles: {} });
      },
    }),
    {
      name: 'dawa-drug-cache',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ profiles }) => ({ profiles }),
    },
  ),
);

const inFlight = new Map<string, Promise<DrugProfile>>();

/** Fetches (or refreshes) a medicine's profile once, however many screens ask for it. */
export function loadProfile(med: Pick<Medication, 'profileKey' | 'rxcui' | 'name'>, force = false): Promise<DrugProfile> {
  const cached = useDrugCache.getState().profiles[med.profileKey];
  if (cached && !force && !isStale(cached)) return Promise.resolve(cached);
  const running = inFlight.get(med.profileKey);
  if (running) return running;
  const promise = buildDrugProfile({ rxcui: med.rxcui, name: med.name })
    .then((profile) => {
      const keyed = { ...profile, key: med.profileKey };
      // Keep good data from an earlier fetch if this one failed outright.
      if (keyed.errors && cached && !cached.errors && !keyed.label) return cached;
      useDrugCache.getState().put(keyed);
      return keyed;
    })
    .finally(() => inFlight.delete(med.profileKey));
  inFlight.set(med.profileKey, promise);
  return promise;
}

export interface ProfileState {
  profile: DrugProfile | undefined;
  loading: boolean;
  error: string | undefined;
  refresh(): void;
}

export function useDrugProfile(med: Medication | undefined): ProfileState {
  const profile = useDrugCache((s) => (med ? s.profiles[med.profileKey] : undefined));
  const [attempt, setAttempt] = useState(0);
  // The outcome of the last finished fetch, tagged with what it was for.
  const [outcome, setOutcome] = useState<{ token: string; error?: string }>();

  const key = med?.profileKey;
  const token = `${key}#${attempt}`;
  const needsFetch = med !== undefined && (!profile || isStale(profile) || attempt > 0);

  useEffect(() => {
    if (!med || !needsFetch) return;
    let cancelled = false;
    loadProfile(med, attempt > 0).then(
      () => {
        if (!cancelled) setOutcome({ token });
      },
      (err: unknown) => {
        if (!cancelled) setOutcome({ token, error: err instanceof Error ? err.message : String(err) });
      },
    );
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt]);

  const finished = outcome?.token === token;
  return {
    profile,
    loading: needsFetch && !finished,
    error:
      (finished ? outcome.error : undefined) ??
      (profile?.errors && !profile.label ? 'Some drug information could not be loaded.' : undefined),
    refresh: () => setAttempt((n) => n + 1),
  };
}

/** Loads profiles for a list of medicines in the background (used by lists and the safety check). */
export function usePrefetchProfiles(meds: Medication[]): void {
  const keys = meds.map((m) => m.profileKey).join(',');
  useEffect(() => {
    for (const med of meds) loadProfile(med).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keys]);
}

export interface SafetyCheck {
  findings: Finding[];
  /** Medicines whose information has not loaded yet; the check is incomplete until it has. */
  pending: Medication[];
}

/** Checks one person's active medicines against each other and their allergies, with the profiles loaded so far. */
function checkMedicines(active: Medication[], allergies: string[], profiles: Record<string, DrugProfile>): SafetyCheck {
  const pending = active.filter((m) => !profiles[m.profileKey]);
  const loaded = active.filter((m) => profiles[m.profileKey]);
  const findings = findInteractions(
    loaded.map((m) => ({ id: m.id, name: shortName(m.name), profile: profiles[m.profileKey] })),
    allergies,
  );
  return { findings, pending };
}

/** Runs the interaction check across one person's active medicines. */
export function useSafetyCheck(person: Person | undefined, meds: Medication[]): SafetyCheck {
  const active = useMemo(() => meds.filter((m) => m.active), [meds]);
  usePrefetchProfiles(active);
  const profiles = useDrugCache((s) => s.profiles);
  const allergies = person?.allergies;
  return useMemo(() => checkMedicines(active, allergies ?? [], profiles), [active, profiles, allergies]);
}

/** Runs the interaction check for each person, for a page that lists everyone (Today). */
export function useSafetyChecks(people: Person[], meds: Medication[]): { person: Person; check: SafetyCheck }[] {
  const active = useMemo(() => meds.filter((m) => m.active), [meds]);
  usePrefetchProfiles(active);
  const profiles = useDrugCache((s) => s.profiles);
  return useMemo(
    () =>
      people.map((person) => ({
        person,
        check: checkMedicines(
          active.filter((m) => m.personId === person.id),
          person.allergies,
          profiles,
        ),
      })),
    [people, active, profiles],
  );
}
