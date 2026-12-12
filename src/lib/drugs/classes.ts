/**
 * How drug labels refer to FDA pharmacologic classes. RxClass gives formal class names
 * ("Nonsteroidal Anti-inflammatory Drug"), while label text says "NSAIDs", "anticoagulants" or
 * "blood thinners". Each entry maps a lowercased class name to a short name for people and the
 * phrases labels use. Plurals are added automatically.
 */
interface ClassWording {
  short: string;
  terms: string[];
}

const ANTICOAGULANT = [
  'anticoagulant',
  'anticoagulation',
  'blood thinner',
  'blood thinning',
  'blood-thinning drug',
  'oral anticoagulant',
];
const ANTIPLATELET = [
  'antiplatelet',
  'antiplatelet agent',
  'antiplatelet drug',
  'platelet aggregation inhibitor',
  'platelet inhibitor',
];
const SEROTONERGIC = ['serotonergic drug', 'serotonergic agent', 'serotonergic medication'];
const CNS_DEPRESSANT = ['cns depressant', 'central nervous system depressant'];
const SEDATIVE = ['sedative', 'tranquilizer', 'sleep aid', 'hypnotic'];
const DIURETIC = ['diuretic'];
const ANTIDIABETIC = ['antidiabetic', 'antidiabetic agent', 'hypoglycemic agent', 'oral hypoglycemic'];

const WORDING: Record<string, ClassWording> = {
  'nonsteroidal anti-inflammatory drug': {
    short: 'NSAID',
    terms: ['nsaid', 'nonsteroidal anti-inflammatory', 'nonsteroidal antiinflammatory'],
  },
  'vitamin k antagonist': { short: 'blood thinner', terms: [...ANTICOAGULANT, 'vitamin k antagonist', 'coumarin'] },
  'factor xa inhibitor': { short: 'blood thinner', terms: [...ANTICOAGULANT, 'factor xa inhibitor'] },
  'direct thrombin inhibitor': { short: 'blood thinner', terms: [...ANTICOAGULANT, 'thrombin inhibitor'] },
  anticoagulant: { short: 'blood thinner', terms: ANTICOAGULANT },
  'platelet aggregation inhibitor': { short: 'antiplatelet', terms: ANTIPLATELET },
  'p2y12 platelet inhibitor': { short: 'antiplatelet', terms: [...ANTIPLATELET, 'p2y12 inhibitor'] },
  'serotonin reuptake inhibitor': {
    short: 'SSRI',
    terms: ['ssri', 'selective serotonin reuptake inhibitor', 'serotonin reuptake inhibitor', ...SEROTONERGIC],
  },
  'serotonin and norepinephrine reuptake inhibitor': {
    short: 'SNRI',
    terms: [
      'snri',
      'serotonin and norepinephrine reuptake inhibitor',
      'serotonin norepinephrine reuptake inhibitor',
      ...SEROTONERGIC,
    ],
  },
  'monoamine oxidase inhibitor': {
    short: 'MAOI',
    terms: ['maoi', 'mao inhibitor', 'monoamine oxidase inhibitor'],
  },
  'opioid agonist': { short: 'opioid', terms: ['opioid', 'opioid analgesic', 'opiate', 'narcotic', ...CNS_DEPRESSANT] },
  'partial opioid agonist': { short: 'opioid', terms: ['opioid', 'opioid analgesic', ...CNS_DEPRESSANT] },
  benzodiazepine: { short: 'benzodiazepine', terms: ['benzodiazepine', ...CNS_DEPRESSANT, ...SEDATIVE] },
  barbiturate: { short: 'barbiturate', terms: ['barbiturate', ...CNS_DEPRESSANT, ...SEDATIVE] },
  'central nervous system depressant': { short: 'sedative', terms: [...CNS_DEPRESSANT, ...SEDATIVE] },
  'muscle relaxant': { short: 'muscle relaxant', terms: ['muscle relaxant', 'skeletal muscle relaxant', ...CNS_DEPRESSANT] },
  'hmg-coa reductase inhibitor': { short: 'statin', terms: ['statin', 'hmg-coa reductase inhibitor'] },
  'angiotensin converting enzyme inhibitor': {
    short: 'ACE inhibitor',
    terms: ['ace inhibitor', 'angiotensin converting enzyme inhibitor', 'acei'],
  },
  'angiotensin 2 receptor blocker': {
    short: 'ARB',
    terms: [
      'arb',
      'angiotensin receptor blocker',
      'angiotensin ii receptor blocker',
      'angiotensin ii receptor antagonist',
      'angiotensin receptor antagonist',
    ],
  },
  'aldosterone antagonist': {
    short: 'potassium-sparing diuretic',
    terms: ['potassium-sparing diuretic', 'aldosterone antagonist', ...DIURETIC],
  },
  'potassium-sparing diuretic': { short: 'potassium-sparing diuretic', terms: ['potassium-sparing diuretic', ...DIURETIC] },
  'thiazide diuretic': { short: 'diuretic', terms: ['thiazide', 'thiazide diuretic', ...DIURETIC] },
  'thiazide-like diuretic': { short: 'diuretic', terms: ['thiazide', 'thiazide-like diuretic', ...DIURETIC] },
  'loop diuretic': { short: 'diuretic', terms: ['loop diuretic', ...DIURETIC] },
  corticosteroid: { short: 'steroid', terms: ['corticosteroid', 'glucocorticoid', 'steroid'] },
  'proton pump inhibitor': { short: 'PPI', terms: ['proton pump inhibitor', 'ppi'] },
  'histamine-2 receptor antagonist': {
    short: 'H2 blocker',
    terms: ['h2 blocker', 'h2-receptor antagonist', 'h2 receptor antagonist', 'h2 antagonist'],
  },
  'histamine-1 receptor antagonist': { short: 'antihistamine', terms: ['antihistamine'] },
  sulfonylurea: { short: 'sulfonylurea', terms: ['sulfonylurea', 'insulin secretagogue', ...ANTIDIABETIC] },
  insulin: { short: 'insulin', terms: ['insulin', ...ANTIDIABETIC] },
  'insulin analog': { short: 'insulin', terms: ['insulin', ...ANTIDIABETIC] },
  // Metformin lowers blood sugar without causing lows, so labels' "hypoglycemic agents" do not apply.
  biguanide: { short: 'diabetes medicine', terms: ['biguanide', 'antidiabetic', 'antidiabetic agent'] },
  'beta-adrenergic blocker': {
    short: 'beta blocker',
    terms: ['beta blocker', 'beta-adrenergic blocker', 'beta-adrenergic blocking agent', 'beta adrenergic blocking'],
  },
  'calcium channel blocker': {
    short: 'calcium channel blocker',
    terms: ['calcium channel blocker', 'calcium channel antagonist', 'calcium antagonist'],
  },
  'cardiac glycoside': { short: 'digitalis glycoside', terms: ['cardiac glycoside', 'digitalis glycoside', 'digitalis'] },
  'macrolide antimicrobial': { short: 'macrolide antibiotic', terms: ['macrolide', 'macrolide antibiotic'] },
  'azole antifungal': { short: 'azole antifungal', terms: ['azole antifungal', 'azole', 'antifungal'] },
  'quinolone antimicrobial': { short: 'fluoroquinolone antibiotic', terms: ['quinolone', 'fluoroquinolone'] },
  'penicillin-class antibacterial': { short: 'penicillin', terms: ['penicillin'] },
  'cephalosporin antibacterial': { short: 'cephalosporin', terms: ['cephalosporin'] },
  'sulfonamide antibacterial': { short: 'sulfa antibiotic', terms: ['sulfonamide', 'sulfa drug', 'sulfa'] },
  'tetracycline-class drug': { short: 'tetracycline antibiotic', terms: ['tetracycline'] },
  anticholinergic: { short: 'anticholinergic', terms: ['anticholinergic', 'antimuscarinic'] },
  'cholinergic muscarinic antagonist': { short: 'anticholinergic', terms: ['anticholinergic', 'antimuscarinic'] },
  'atypical antipsychotic': { short: 'antipsychotic', terms: ['antipsychotic', 'atypical antipsychotic', 'neuroleptic'] },
  'typical antipsychotic': { short: 'antipsychotic', terms: ['antipsychotic', 'neuroleptic'] },
  'tricyclic antidepressant': { short: 'tricyclic antidepressant', terms: ['tricyclic antidepressant', 'tricyclic', 'tca'] },
  'l-thyroxine': { short: 'thyroid hormone', terms: ['thyroid hormone', 'thyroid medication'] },
  'anti-epileptic agent': {
    short: 'seizure medicine',
    terms: ['antiepileptic', 'antiepileptic drug', 'anticonvulsant', 'aed'],
  },
  'potassium salt': { short: 'potassium supplement', terms: ['potassium supplement', 'potassium salt', 'potassium-containing'] },
  bisphosphonate: { short: 'bisphosphonate', terms: ['bisphosphonate'] },
  'phosphodiesterase 5 inhibitor': {
    short: 'PDE5 inhibitor',
    terms: ['pde5 inhibitor', 'pde-5 inhibitor', 'phosphodiesterase 5 inhibitor', 'phosphodiesterase type 5 inhibitor'],
  },
  'nitrate vasodilator': { short: 'nitrate', terms: ['nitrate', 'organic nitrate', 'nitroglycerin'] },
  'alpha-1 adrenergic blocker': {
    short: 'alpha blocker',
    terms: ['alpha blocker', 'alpha-blocker', 'alpha-adrenergic blocker', 'alpha-adrenergic blocking agent'],
  },
  'central nervous system stimulant': { short: 'stimulant', terms: ['stimulant', 'cns stimulant'] },
};

export function withPlurals(terms: string[]): string[] {
  const out = new Set<string>();
  for (const raw of terms) {
    const t = raw.trim().toLowerCase();
    if (!t) continue;
    out.add(t);
    if (!t.endsWith('s')) out.add(`${t}s`);
  }
  return [...out];
}

/** Short name for a class, e.g. "NSAID" for "Nonsteroidal Anti-inflammatory Drug". */
export function shortClassName(className: string): string {
  return WORDING[className.toLowerCase()]?.short ?? className;
}

/** Phrases a label may use for an FDA pharmacologic (EPC) class. */
export function classTerms(className: string): string[] {
  const key = className.toLowerCase();
  const wording = WORDING[key];
  const terms = [key, ...(wording?.terms ?? [])];
  if (/hypnotic|sedative/.test(key)) terms.push(...CNS_DEPRESSANT, ...SEDATIVE);
  return withPlurals(terms);
}

export interface MechanismWording {
  short: string;
  terms: string[];
}

/**
 * Phrases for enzyme and transporter mechanisms, which labels use a lot ("strong CYP3A4
 * inhibitors", "inhibitors of CYP2C9", "P-gp inhibitors"). Returns null for mechanisms labels
 * rarely name directly.
 */
export function mechanismWording(mechanism: string): MechanismWording | null {
  const key = mechanism.toLowerCase();
  const cyp = /^cytochrome p450 (\w+) (inhibitor|inducer)s?$/.exec(key);
  if (cyp) {
    const [, iso, noun] = cyp;
    return {
      short: `CYP${iso.toUpperCase()} ${noun}`,
      terms: withPlurals([`cyp${iso} ${noun}`, `cyp ${iso} ${noun}`]).concat([
        `${noun}s of cyp${iso}`,
        `${noun} of cyp${iso}`,
      ]),
    };
  }
  const pgp = /^p-glycoprotein (inhibitor|inducer)s?$/.exec(key);
  if (pgp) {
    const noun = pgp[1];
    return {
      short: `P-gp ${noun}`,
      terms: withPlurals([`p-gp ${noun}`, `p-glycoprotein ${noun}`, `pgp ${noun}`]).concat([
        `${noun}s of p-gp`,
        `${noun}s of p-glycoprotein`,
      ]),
    };
  }
  return null;
}
