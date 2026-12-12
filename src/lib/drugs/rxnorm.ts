import { getJson } from './http';
import type { DrugConcept, Ingredient } from './types';

/** NLM's RxNorm API: free, no key, allows browser (CORS) requests. https://lhncbc.nlm.nih.gov/RxNav/APIs/ */
export const RXNAV_BASE = 'https://rxnav.nlm.nih.gov/REST';

interface ApproximateTermResponse {
  approximateGroup?: {
    candidate?: { rxcui: string; name?: string; source?: string; rank?: string; score?: string }[];
  };
}

interface SpellingResponse {
  suggestionGroup?: { suggestionList?: { suggestion?: string[] } | null };
}

interface ConceptProperties {
  rxcui: string;
  name: string;
  tty: string;
  synonym?: string;
}

interface RelatedResponse {
  relatedGroup?: { conceptGroup?: { tty: string; conceptProperties?: ConceptProperties[] }[] };
}

interface PropertiesResponse {
  properties?: ConceptProperties | null;
}

interface RxClassResponse {
  rxclassDrugInfoList?: {
    rxclassDrugInfo?: {
      rela: string;
      rxclassMinConceptItem: { className: string; classType: string };
    }[];
  };
}

/** Term types for products a person can actually hold: generic/branded drugs and packs. */
export const PRODUCT_TTYS = ['SCD', 'SBD', 'GPCK', 'BPCK'];

function approximateCandidates(data: ApproximateTermResponse | null): DrugConcept[] {
  const seen = new Set<string>();
  const out: DrugConcept[] = [];
  for (const c of data?.approximateGroup?.candidate ?? []) {
    if (c.source !== 'RXNORM' || !c.name || seen.has(c.rxcui)) continue;
    seen.add(c.rxcui);
    out.push({ rxcui: c.rxcui, name: c.name });
  }
  return out;
}

/**
 * Search returns ingredients and brands alongside dose-form groups and partial products
 * ("Lipitor Pill", "atorvastatin 20 MG [Lipitor]"). People pick a medicine first and its strength
 * second, so names that look like an ingredient or brand are kept when there are any.
 */
export function preferMedicineNames(concepts: DrugConcept[]): DrugConcept[] {
  const looksLikeMedicine = (name: string) =>
    !/\d/.test(name) && !/[[\]]/.test(name) && !/\b(Pill|Product|Products)$/i.test(name);
  const medicines = concepts.filter((c) => looksLikeMedicine(c.name));
  return medicines.length > 0 ? medicines : concepts;
}

export interface SearchResult {
  concepts: DrugConcept[];
  /** Set when nothing matched the typed text and these results are for a spelling correction. */
  correctedTo?: string;
}

/** Finds medicines by name, tolerating partial words and misspellings ("lipitr" → Lipitor). */
export async function searchDrugs(term: string): Promise<SearchResult> {
  const q = term.trim();
  if (q.length < 3) return { concepts: [] };
  const url = `${RXNAV_BASE}/approximateTerm.json?term=${encodeURIComponent(q)}&maxEntries=30&option=1`;
  const concepts = preferMedicineNames(approximateCandidates(await getJson<ApproximateTermResponse>(url))).slice(0, 10);
  if (concepts.length > 0) return { concepts };

  const spelling = await getJson<SpellingResponse>(
    `${RXNAV_BASE}/spellingsuggestions.json?name=${encodeURIComponent(q)}`,
  );
  const suggestion = spelling?.suggestionGroup?.suggestionList?.suggestion?.[0];
  if (!suggestion) return { concepts: [] };
  const retry = await getJson<ApproximateTermResponse>(
    `${RXNAV_BASE}/approximateTerm.json?term=${encodeURIComponent(suggestion)}&maxEntries=30&option=1`,
  );
  return { concepts: preferMedicineNames(approximateCandidates(retry)).slice(0, 10), correctedTo: suggestion };
}

/**
 * Lists the exact products (strength and form) for a medicine, single-ingredient products first
 * and, for a brand, the branded products before their generic equivalents.
 */
export async function getProducts(concept: DrugConcept): Promise<DrugConcept[]> {
  const id = encodeURIComponent(concept.rxcui);
  const [props, related] = await Promise.all([
    getJson<PropertiesResponse>(`${RXNAV_BASE}/rxcui/${id}/properties.json`),
    getJson<RelatedResponse>(`${RXNAV_BASE}/rxcui/${id}/related.json?tty=${PRODUCT_TTYS.join('+')}`),
  ]);
  const tty = props?.properties?.tty ?? concept.tty ?? '';
  if (PRODUCT_TTYS.includes(tty)) {
    return [{ rxcui: concept.rxcui, name: props?.properties?.name ?? concept.name, tty }];
  }
  const products: DrugConcept[] = [];
  for (const group of related?.relatedGroup?.conceptGroup ?? []) {
    for (const c of group.conceptProperties ?? []) products.push({ rxcui: c.rxcui, name: c.name, tty: c.tty });
  }
  const isBrand = tty === 'BN' || tty.startsWith('SBD') || tty === 'BPCK';
  const rank = (p: DrugConcept) =>
    (p.name.includes(' / ') ? 2 : 0) + ((p.tty === 'SBD' || p.tty === 'BPCK') === isBrand ? 0 : 1);
  return products
    .map((p) => ({ p, rank: rank(p) }))
    .sort((a, b) => a.rank - b.rank || a.p.name.localeCompare(b.p.name, 'en', { numeric: true }))
    .map(({ p }) => p);
}

export interface ConceptDetails {
  rxcui: string;
  name: string;
  tty: string;
  ingredients: Ingredient[];
  brandNames: string[];
}

/** Resolves a concept's ingredients and brand names. */
export async function getConceptDetails(rxcui: string): Promise<ConceptDetails> {
  const [props, related] = await Promise.all([
    getJson<PropertiesResponse>(`${RXNAV_BASE}/rxcui/${encodeURIComponent(rxcui)}/properties.json`),
    getJson<RelatedResponse>(`${RXNAV_BASE}/rxcui/${encodeURIComponent(rxcui)}/related.json?tty=IN+BN`),
  ]);
  const tty = props?.properties?.tty ?? '';
  const name = props?.properties?.name ?? '';
  const groups = related?.relatedGroup?.conceptGroup ?? [];
  const pick = (t: string) => groups.find((g) => g.tty === t)?.conceptProperties ?? [];

  let ingredients: Ingredient[] = pick('IN').map((c) => ({ rxcui: c.rxcui, name: c.name.toLowerCase() }));
  if (ingredients.length === 0 && tty === 'IN') ingredients = [{ rxcui, name: name.toLowerCase() }];

  // An ingredient's brand list includes combination products (atorvastatin → Caduet), so brand
  // names are only kept for a brand or a branded product.
  let brandNames: string[] = [];
  if (tty === 'BN') brandNames = [name];
  else if (tty === 'SBD' || tty === 'BPCK' || tty.startsWith('SBD')) brandNames = pick('BN').map((c) => c.name);

  return { rxcui, name, tty, ingredients, brandNames };
}

export interface DrugClasses {
  /** FDA established pharmacologic classes (EPC). */
  classes: string[];
  /** FDA mechanism-of-action classes (MoA). */
  mechanisms: string[];
}

/** Looks up the FDA pharmacologic classes for one ingredient via RxClass (DailyMed source). */
export async function getIngredientClasses(ingredientRxcui: string): Promise<DrugClasses> {
  const data = await getJson<RxClassResponse>(
    `${RXNAV_BASE}/rxclass/class/byRxcui.json?rxcui=${encodeURIComponent(ingredientRxcui)}&relaSource=DAILYMED`,
  );
  const classes = new Set<string>();
  const mechanisms = new Set<string>();
  for (const info of data?.rxclassDrugInfoList?.rxclassDrugInfo ?? []) {
    const name = info.rxclassMinConceptItem.className;
    if (info.rela === 'has_epc') classes.add(name);
    else if (info.rela === 'has_moa') mechanisms.add(name);
  }
  return { classes: [...classes], mechanisms: [...mechanisms] };
}
