import { getJson } from './http';
import { type OpenFdaLabel, scoreLabel, summarizeLabel } from './label';
import type { LabelSummary } from './types';

/**
 * openFDA's drug label endpoint: FDA-approved labeling (SPL) for prescription and OTC drugs.
 * Free and public domain. Without an API key the limit is 1,000 requests a day per IP address,
 * which is per device here because the app calls it directly. https://open.fda.gov/apis/drug/label/
 */
export const OPENFDA_LABEL_URL = 'https://api.fda.gov/drug/label.json';

interface LabelResponse {
  results?: OpenFdaLabel[];
}

function phrase(value: string): string {
  return `"${value.replace(/"/g, '').trim()}"`;
}

async function searchLabels(query: string, limit: number): Promise<OpenFdaLabel[]> {
  const data = await getJson<LabelResponse>(
    `${OPENFDA_LABEL_URL}?search=${encodeURIComponent(query)}&limit=${limit}`,
  );
  return data?.results ?? [];
}

/**
 * Finds the best FDA label for a product: first by RxCUI (exact product), then by all of its
 * ingredient names (generic name), so an ingredient-level choice still gets a label.
 */
export async function fetchLabel(opts: { rxcui?: string; ingredients: string[] }): Promise<LabelSummary | null> {
  let candidates: OpenFdaLabel[] = [];
  if (opts.rxcui) {
    candidates = await searchLabels(`openfda.rxcui:${phrase(opts.rxcui)}`, 5);
  }
  if (candidates.length === 0 && opts.ingredients.length > 0) {
    const query = opts.ingredients
      .slice(0, 4)
      .map((name) => `openfda.generic_name:${phrase(name)}`)
      .join(' AND ');
    candidates = await searchLabels(query, 10);
  }
  if (candidates.length === 0) return null;
  const best = candidates
    .map((label) => ({ label, score: scoreLabel(label, { rxcui: opts.rxcui, ingredientCount: opts.ingredients.length }) }))
    .sort((a, b) => b.score - a.score)[0].label;
  return summarizeLabel(best);
}
