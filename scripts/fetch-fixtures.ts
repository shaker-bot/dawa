/**
 * Rebuilds the drug profile fixtures used by the unit tests from the live RxNorm, RxClass and
 * openFDA APIs, then prints the interaction findings for them.
 *
 *   npx tsx scripts/fetch-fixtures.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { findInteractions } from '../src/lib/drugs/interactions';
import { buildDrugProfile } from '../src/lib/drugs/profile';
import { getProducts, searchDrugs } from '../src/lib/drugs/rxnorm';
import type { DrugProfile } from '../src/lib/drugs/types';

/** Search text, and a piece of the product name to pick (strength and form). */
const DRUGS: [string, string][] = [
  ['lipitor', 'atorvastatin 20 MG Oral Tablet [Lipitor]'],
  ['warfarin', 'warfarin sodium 5 MG Oral Tablet'],
  ['clarithromycin', 'clarithromycin 500 MG Oral Tablet'],
  ['advil', 'ibuprofen 200 MG Oral Tablet [Advil]'],
  ['tylenol', 'acetaminophen 500 MG Oral Tablet [Tylenol]'],
  ['tylenol pm', 'diphenhydramine'],
  ['sertraline', 'sertraline 50 MG Oral Tablet'],
  ['lisinopril', 'lisinopril 10 MG Oral Tablet'],
  ['metformin', 'metformin hydrochloride 500 MG Oral Tablet'],
  ['aspirin', 'aspirin 81 MG Delayed Release Oral Tablet'],
];

async function main() {
  const outDir = join(__dirname, '..', 'src', 'lib', 'drugs', '__fixtures__');
  mkdirSync(outDir, { recursive: true });
  const profiles: Record<string, DrugProfile> = {};

  for (const [query, productHint] of DRUGS) {
    const { concepts } = await searchDrugs(query);
    if (concepts.length === 0) throw new Error(`No search results for ${query}`);
    const products = await getProducts(concepts[0]);
    const product = products.find((p) => p.name.includes(productHint)) ?? products[0];
    if (!product) throw new Error(`No products for ${concepts[0].name}`);
    const profile = await buildDrugProfile({ rxcui: product.rxcui, name: product.name });
    if (profile.errors) throw new Error(`${query}: ${profile.errors.join('; ')}`);
    profiles[query] = profile;
    console.log(
      `${query} -> ${product.name} (${product.rxcui}) | ingredients: ${profile.ingredients
        .map((i) => i.name)
        .join(', ')} | classes: ${profile.classes.join(', ') || '-'} | label: ${profile.label?.title ?? 'none'} (${
        profile.label?.kind ?? '-'
      })`,
    );
  }

  writeFileSync(join(outDir, 'profiles.json'), `${JSON.stringify(profiles, null, 1)}\n`);

  const meds = Object.entries(profiles).map(([id, profile]) => ({ id, name: id, profile }));
  const findings = findInteractions(meds, ['penicillin']);
  console.log(`\n${findings.length} findings`);
  for (const f of findings) {
    console.log(`\n[${f.strength}] ${f.kind}: ${f.title}\n  ${f.summary}`);
    for (const e of f.evidence) {
      for (const ex of e.excerpts.slice(0, 1)) console.log(`  > (${e.labelTitle}, ${ex.sectionTitle}) ${ex.text}`);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
