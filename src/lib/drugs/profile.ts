import { fetchLabel } from './openfda';
import { PRODUCT_TTYS, getConceptDetails, getIngredientClasses } from './rxnorm';
import type { DrugProfile, Ingredient } from './types';

export function customKey(name: string): string {
  return `custom:${name.trim().toLowerCase()}`;
}

/** A profile is refreshed after 30 days, or after an hour if a lookup failed last time. */
export function isStale(profile: DrugProfile, now = Date.now()): boolean {
  const age = now - new Date(profile.fetchedAt).getTime();
  if (profile.errors && profile.errors.length > 0) return age > 60 * 60 * 1000;
  return age > 30 * 24 * 60 * 60 * 1000;
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/**
 * Gathers everything the app needs for one medicine: ingredients and brand (RxNorm), FDA
 * pharmacologic classes (RxClass) and the FDA label (openFDA). Each lookup can fail on its own;
 * failures are recorded so the profile is retried later instead of being treated as "no data".
 */
export async function buildDrugProfile(input: { rxcui?: string; name: string }): Promise<DrugProfile> {
  const errors: string[] = [];
  let ingredients: Ingredient[] = [];
  let brandNames: string[] = [];
  let tty = '';

  if (input.rxcui) {
    try {
      const details = await getConceptDetails(input.rxcui);
      ingredients = details.ingredients;
      brandNames = details.brandNames;
      tty = details.tty;
    } catch (err) {
      errors.push(`RxNorm: ${errorMessage(err)}`);
    }
  }
  if (ingredients.length === 0) {
    // Typed-in medicines and supplements are matched by the name the caregiver entered.
    ingredients = [{ name: input.name.trim().toLowerCase() }];
  }

  const classes = new Set<string>();
  const mechanisms = new Set<string>();
  const withRxcui = ingredients.filter((i) => i.rxcui).slice(0, 5);
  const classResults = await Promise.allSettled(withRxcui.map((i) => getIngredientClasses(i.rxcui!)));
  for (const result of classResults) {
    if (result.status === 'fulfilled') {
      result.value.classes.forEach((c) => classes.add(c));
      result.value.mechanisms.forEach((m) => mechanisms.add(m));
    } else {
      errors.push(`RxClass: ${errorMessage(result.reason)}`);
    }
  }

  let label = null;
  try {
    label = await fetchLabel({
      rxcui: input.rxcui && PRODUCT_TTYS.includes(tty) ? input.rxcui : undefined,
      ingredients: ingredients.map((i) => i.name),
    });
  } catch (err) {
    errors.push(`openFDA: ${errorMessage(err)}`);
  }

  return {
    key: input.rxcui ?? customKey(input.name),
    rxcui: input.rxcui,
    name: input.name,
    ingredients,
    brandNames,
    classes: [...classes],
    mechanisms: [...mechanisms],
    label,
    fetchedAt: new Date().toISOString(),
    errors: errors.length > 0 ? errors : undefined,
  };
}
