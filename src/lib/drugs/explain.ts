import { shortClassName } from './classes';
import { getJson } from './http';
import type { Finding, LabelEvidence, MatchTerm, Strength } from './interactions';
import { type OpenFdaLabel, sectionText, truncate } from './label';
import { OPENFDA_LABEL_URL } from './openfda';
import type { DrugProfile, LabelKind } from './types';

/**
 * The explanation pane: longer, plainer reading about one medicine or one interaction, built only
 * from public sources (the FDA label on openFDA, NLM's RxNorm/RxClass) plus fixed wording in this
 * file. Nothing here is a clinical judgement; every section says where it came from.
 */

export interface ExplainSection {
  key: string;
  title: string;
  /** The first sentence or two, shown before the full text is opened. */
  lead: string;
  text: string;
  /** True when the label section is written for patients (Medication Guide, patient information). */
  forPatients?: boolean;
}

export interface LabelDetails {
  setId: string;
  kind: LabelKind;
  sections: ExplainSection[];
}

export interface Source {
  title: string;
  publisher: string;
  url: string;
}

const MAX_SECTION_CHARS = 9000;

/** What the pane reads from a prescription label, in reading order. */
const RX_SECTIONS: [string, string, boolean?][] = [
  ['indications_and_usage', 'What it is for'],
  ['mechanism_of_action', 'How it works'],
  ['spl_medguide', 'Medication Guide (written for patients)', true],
  ['patient_medication_information', 'Patient information (written for patients)', true],
  ['information_for_patients', 'What patients should know', true],
  ['dosage_and_administration', 'How it is usually taken'],
  ['pregnancy', 'Pregnancy'],
  ['lactation', 'Breastfeeding'],
  ['nursing_mothers', 'Breastfeeding'],
  ['geriatric_use', 'Older adults'],
  ['pediatric_use', 'Children'],
  ['overdosage', 'Overdose'],
  ['storage_and_handling', 'Storage'],
];

/** What the pane reads from an OTC "Drug Facts" label. */
const OTC_SECTIONS: [string, string, boolean?][] = [
  ['purpose', 'What it is for'],
  ['indications_and_usage', 'Uses'],
  ['active_ingredient', 'Active ingredients'],
  ['dosage_and_administration', 'Directions'],
  ['pregnancy_or_breast_feeding', 'Pregnancy and breastfeeding'],
  ['keep_out_of_reach_of_children', 'Keep out of reach of children'],
  ['other_information', 'Storage and other information'],
];

/**
 * The first one or two sentences of a passage. A full stop ends a sentence only when a capital
 * letter or bullet follows, so "e.g." and "2.5 mg" do not.
 */
export function leadSentences(text: string, count = 2, max = 320): string {
  const ends = [...text.matchAll(/[.!?](?=\s+[A-Z•(]|$)/g)].map((m) => (m.index ?? 0) + 1);
  const end = ends[Math.min(count, ends.length) - 1];
  const lead = (end ? text.slice(0, end) : text).trim();
  return lead.length > max ? truncate(lead, max) : lead;
}

/** Subsection headings that labels keep at the start of a section ("12.1 Mechanism of Action", "8.1 Pregnancy Risk Summary"). */
const SUBHEADING_RE =
  /^(?:\d{1,2}(?:\.\d{1,2})*\s+)?(?:mechanism of action|overdosage|signs and symptoms|pregnancy exposure registry|pregnancy|risk summary|lactation|geriatric use|pediatric use|nursing mothers|storage and handling|uses|purpose|directions|other information)\s+(?=[A-Z0-9•(])/i;

export function stripSubheadings(text: string): string {
  let out = text;
  for (let i = 0; i < 4; i++) {
    const next = out.replace(SUBHEADING_RE, '');
    if (next === out) break;
    out = next;
  }
  return out;
}

/** Medication Guides open with boilerplate ("Read this Medication Guide before you start…"). */
function dropGuideBoilerplate(text: string): string {
  const start = text.search(/\bWhat is the most important information\b|\bWhat is [A-Z][\w-]*\??\s/);
  return start > 0 && start < 1500 ? text.slice(start) : text;
}

export function summarizeDetails(label: OpenFdaLabel, kind: LabelKind): LabelDetails {
  const spec = kind === 'otc' ? OTC_SECTIONS : RX_SECTIONS;
  const sections: ExplainSection[] = [];
  const seenTitles = new Set<string>();
  for (const [key, title, forPatients] of spec) {
    let text = sectionText(label, key);
    if (!text || seenTitles.has(title)) continue;
    if (key === 'spl_medguide' || key === 'patient_medication_information') text = dropGuideBoilerplate(text);
    text = stripSubheadings(text);
    if (text.length < 12) continue;
    seenTitles.add(title);
    const full = truncate(text, MAX_SECTION_CHARS);
    sections.push({ key, title, lead: leadSentences(full), text: full, forPatients });
  }
  // Only one patient-written section is needed; keep the first (the Medication Guide when there is one).
  const firstPatient = sections.findIndex((s) => s.forPatients);
  const deduped = sections.filter((s, i) => !s.forPatients || i === firstPatient);
  return { setId: label.set_id ?? label.id ?? '', kind, sections: deduped };
}

interface LabelResponse {
  results?: OpenFdaLabel[];
}

/** Fetches the full FDA label for a set id. The cached profile keeps only the parts the checker needs. */
export async function fetchLabelDetails(setId: string, kind: LabelKind): Promise<LabelDetails | null> {
  const data = await getJson<LabelResponse>(
    `${OPENFDA_LABEL_URL}?search=${encodeURIComponent(`set_id:"${setId.replace(/"/g, '')}"`)}&limit=1`,
  );
  const label = data?.results?.[0];
  return label ? summarizeDetails(label, kind) : null;
}

/* Plain-language glossary ---------------------------------------------------------------------- */

/**
 * Short, general descriptions of the medicine types the checker knows (keyed by the short names in
 * classes.ts). These describe the type of medicine, not this person's situation.
 */
const CLASS_NOTES: Record<string, string> = {
  NSAID:
    'Pain and fever relievers such as ibuprofen and naproxen. They can irritate the stomach, raise the risk of bleeding, and affect the kidneys and blood pressure.',
  'blood thinner':
    'Medicines that slow blood clotting. Anything else that raises bleeding risk or changes how the blood thinner is cleared can matter.',
  antiplatelet:
    'Medicines that stop platelets clumping, such as aspirin or clopidogrel. Combined with other blood thinners, bleeding risk goes up.',
  SSRI: 'Antidepressants that raise serotonin. Combined with other serotonin-raising medicines, there is a risk of serotonin syndrome; with NSAIDs or blood thinners, of bleeding.',
  SNRI: 'Antidepressants that raise serotonin and norepinephrine. They share the serotonin and bleeding cautions of SSRIs.',
  MAOI: 'An older group of antidepressants with many serious interactions, including with other antidepressants, some pain medicines and some foods.',
  opioid:
    'Strong pain medicines. With other medicines that cause drowsiness (sleep aids, benzodiazepines, alcohol), breathing can slow dangerously.',
  benzodiazepine: 'Calming and sleep medicines. They add to the drowsiness of opioids, alcohol and other sedatives.',
  sedative: 'Medicines that cause drowsiness. Several together add up, which affects alertness, balance and breathing.',
  'muscle relaxant': 'Medicines for muscle spasm that often cause drowsiness, which adds to other sedatives.',
  statin:
    'Cholesterol medicines. Some medicines raise statin levels in the blood, which raises the risk of muscle problems.',
  'ACE inhibitor':
    'Blood pressure medicines that can raise potassium and affect the kidneys, especially with NSAIDs, diuretics or potassium supplements.',
  ARB: 'Blood pressure medicines similar to ACE inhibitors, with the same cautions about potassium and kidneys.',
  'potassium-sparing diuretic':
    'Water pills that keep potassium in the body. With potassium supplements, ACE inhibitors or ARBs, potassium can rise too high.',
  diuretic: 'Water pills. They change salt, potassium and fluid levels, which affects several other medicines.',
  steroid:
    'Anti-inflammatory steroid medicines. With NSAIDs they raise stomach bleeding risk; they can also raise blood sugar.',
  PPI: 'Stomach-acid reducers. Lower stomach acid changes how some other medicines are absorbed.',
  'H2 blocker': 'Stomach-acid reducers. Lower stomach acid changes how some other medicines are absorbed.',
  antihistamine: 'Allergy medicines. Older ones cause drowsiness and dry mouth, which add to similar medicines.',
  sulfonylurea:
    'Diabetes medicines that make the body release insulin. Some medicines strengthen them, which can cause low blood sugar.',
  insulin:
    'Diabetes treatment. Medicines that change blood sugar or hide its warning signs (such as beta blockers) matter.',
  'diabetes medicine': 'Medicines that lower blood sugar.',
  'beta blocker':
    'Heart and blood pressure medicines that slow the heart rate. They can hide the warning signs of low blood sugar.',
  'calcium channel blocker':
    'Heart and blood pressure medicines. Several are broken down by the CYP3A4 enzyme, so CYP3A4 inhibitors can raise their levels.',
  'digitalis glycoside': 'Heart medicines such as digoxin, where a small rise in blood level can cause side effects.',
  'macrolide antibiotic':
    'Antibiotics such as clarithromycin and erythromycin. Several slow the CYP3A4 enzyme, raising the levels of other medicines.',
  'azole antifungal':
    'Antifungal medicines. Many slow liver enzymes (CYP3A4, CYP2C9), raising the levels of other medicines.',
  'fluoroquinolone antibiotic':
    'Antibiotics such as ciprofloxacin. Minerals (calcium, iron, antacids) can block their absorption, and some affect heart rhythm.',
  anticholinergic:
    'Medicines that block acetylcholine. Several together add up dry mouth, constipation, confusion and urine retention, especially in older adults.',
  antipsychotic:
    'Medicines for psychosis and mood. Some affect heart rhythm or cause drowsiness that adds to sedatives.',
  'tricyclic antidepressant': 'An older group of antidepressants with anticholinergic and heart-rhythm effects.',
  'thyroid hormone': 'Thyroid replacement. Calcium, iron and antacids taken at the same time can block its absorption.',
  'seizure medicine':
    'Medicines for epilepsy. Several speed up or slow down liver enzymes, changing the levels of other medicines.',
  'potassium supplement': 'Potassium. With medicines that keep potassium in the body, levels can rise too high.',
  'PDE5 inhibitor': 'Medicines such as sildenafil. With nitrates, blood pressure can drop dangerously.',
  nitrate: 'Heart medicines such as nitroglycerin. With PDE5 inhibitors, blood pressure can drop dangerously.',
  'alpha blocker':
    'Medicines for blood pressure or prostate symptoms that can cause dizziness on standing, which adds to other blood-pressure-lowering medicines.',
  stimulant: 'Medicines that raise alertness, heart rate and blood pressure.',
};

/** A plain-language note on a type of medicine, or undefined when the app has none. */
export function classNote(className: string): string | undefined {
  return CLASS_NOTES[shortClassName(className)] ?? CLASS_NOTES[className];
}

/** A plain-language note for an enzyme or transporter mechanism (CYP450, P-gp). */
export function mechanismNote(mechanismShort: string): string | undefined {
  const cyp = /^CYP(\w+) (inhibitor|inducer)$/.exec(mechanismShort);
  if (cyp) {
    return cyp[2] === 'inhibitor'
      ? `CYP${cyp[1]} is a liver enzyme that breaks down many medicines. An inhibitor slows it down, so medicines it clears can build up in the blood.`
      : `CYP${cyp[1]} is a liver enzyme that breaks down many medicines. An inducer speeds it up, so medicines it clears can wear off faster and work less well.`;
  }
  const pgp = /^P-gp (inhibitor|inducer)$/.exec(mechanismShort);
  if (pgp) {
    return pgp[1] === 'inhibitor'
      ? 'P-glycoprotein (P-gp) pumps some medicines out of the body. An inhibitor slows the pump, so those medicines can build up.'
      : 'P-glycoprotein (P-gp) pumps some medicines out of the body. An inducer speeds the pump up, so those medicines can work less well.';
  }
  return undefined;
}

/** Plain words for each type of match the checker makes, to follow "The X label …". */
export function matchNote(term: MatchTerm, mentionedName: string): string {
  switch (term.kind) {
    case 'ingredient':
    case 'brand':
    case 'name':
      return `names ${mentionedName} directly ("${term.term}").`;
    case 'class':
      return `talks about a whole type of medicine ("${term.term}"), and ${mentionedName} belongs to it (${term.via}).`;
    case 'mechanism':
      return `talks about medicines that act on a liver enzyme or drug pump ("${term.term}"), and ${mentionedName} is one (${term.via}).`;
  }
}

/* Interaction explanations --------------------------------------------------------------------- */

export interface Explained {
  /** What the checker found, in one or two sentences. */
  what: string;
  /** Why the medicines were matched, one line per reason. */
  why: string[];
  /** Background on the types of medicine or mechanisms involved. */
  background: { term: string; note: string }[];
  /** What the wording level means. */
  level: string;
  /** Questions worth bringing to a pharmacist or doctor. */
  questions: string[];
}

const LEVEL_NOTES: Record<Strength, string> = {
  avoid:
    'The label uses strong wording here: "avoid", "contraindicated", "do not use" or "not recommended". It describes the label text, not how serious this is for this person. Talk to a pharmacist or doctor before the next dose, but do not stop a prescribed medicine without asking.',
  caution:
    'The label describes an effect or a risk, or says to monitor or adjust the dose. Many such combinations are used safely with a plan. Make sure the prescriber knows about both.',
  mentioned:
    'The label mentions the other medicine without saying what to do. It may be minor, but it is worth asking about.',
  'no-effect': 'The label says this combination was studied and no meaningful effect was found.',
};

function strengthQuestions(strength: Strength): string[] {
  switch (strength) {
    case 'avoid':
      return [
        'Is this combination right for this person, or is there an alternative?',
        'If they are taken together, what signs should I watch for?',
      ];
    case 'caution':
      return ['Does the dose or timing need to change?', 'Is any monitoring (blood tests, blood pressure) needed?'];
    case 'mentioned':
      return ['Does this mention apply to this person?'];
    case 'no-effect':
      return [];
  }
}

function nameOf(id: string, names: Record<string, string>): string {
  return names[id] ?? 'the other medicine';
}

function evidenceReasons(e: LabelEvidence, names: Record<string, string>): string[] {
  const mentioned = nameOf(e.mentionedMedId, names);
  return e.matches.slice(0, 3).map((m) => `The ${e.labelTitle} label ${matchNote(m, mentioned)}`);
}

/**
 * Builds the long explanation of one finding. `names` maps medicine ids to display names, and
 * `profiles` maps them to drug profiles, for background on classes and mechanisms.
 */
export function explainFinding(
  finding: Finding,
  names: Record<string, string>,
  profiles: Record<string, DrugProfile | undefined>,
): Explained {
  const meds = finding.medIds.map((id) => nameOf(id, names));
  const background = new Map<string, string>();
  const why: string[] = [];
  const questions: string[] = [];

  const addClass = (cls: string) => {
    const note = classNote(cls);
    if (note) background.set(shortClassName(cls), note);
  };

  switch (finding.kind) {
    case 'label':
      for (const e of finding.evidence) {
        why.push(...evidenceReasons(e, names));
        for (const m of e.matches) {
          if (m.kind === 'class') {
            const note = classNote(m.via);
            if (note) background.set(m.via, note);
          }
          if (m.kind === 'mechanism') {
            const note = mechanismNote(m.via);
            if (note) background.set(m.via, note);
          }
        }
      }
      // Also explain each medicine's own type, which is often why labels mention it.
      for (const id of finding.medIds) (profiles[id]?.classes ?? []).slice(0, 2).forEach(addClass);
      questions.push(...strengthQuestions(finding.strength));
      break;
    case 'duplicate-ingredient':
      why.push(`${meds.join(' and ')} contain the same active ingredient.`);
      questions.push(
        'Are both meant to be taken, or is one replacing the other?',
        'What is the most of this ingredient that can be taken in a day, from all products together?',
      );
      break;
    case 'same-class':
      why.push(`${meds.join(' and ')} are the same type of medicine, so their effects and side effects can add up.`);
      for (const id of finding.medIds) (profiles[id]?.classes ?? []).forEach(addClass);
      questions.push('Is taking two medicines of this type intended?', 'Which side effects should I watch for?');
      break;
    case 'allergy':
      why.push(`The medicine's name, ingredients or type matched an allergy recorded for this person.`);
      questions.push(
        'Is this the same substance as the allergy, or only a similar name?',
        'If it is related, is there a safer alternative?',
      );
      break;
  }

  return {
    what: finding.summary,
    why,
    background: [...background].map(([term, note]) => ({ term, note })),
    level: LEVEL_NOTES[finding.strength],
    questions,
  };
}

/* Sources -------------------------------------------------------------------------------------- */

/** The places the pane drew from, plus consumer reading at MedlinePlus. */
export function sourcesFor(profile: DrugProfile): Source[] {
  const out: Source[] = [];
  if (profile.label) {
    out.push({
      title: `FDA label: ${profile.label.title}${profile.label.effectiveDate ? ` (updated ${profile.label.effectiveDate})` : ''}`,
      publisher: 'U.S. FDA via openFDA, on DailyMed',
      url: profile.label.dailyMedUrl,
    });
  }
  if (profile.rxcui) {
    out.push({
      title: 'Ingredients, brands and drug classes',
      publisher: 'NLM RxNorm and RxClass',
      url: `https://mor.nlm.nih.gov/RxNav/search?searchBy=RXCUI&searchTerm=${encodeURIComponent(profile.rxcui)}`,
    });
  }
  const ingredient = profile.ingredients[0]?.name ?? profile.name;
  out.push({
    title: `Search MedlinePlus for ${ingredient}`,
    publisher: 'U.S. National Library of Medicine (written for patients)',
    url: `https://vsearch.nlm.nih.gov/vivisimo/cgi-bin/query-meta?v%3Aproject=medlineplus&v%3Asources=medlineplus-bundle&query=${encodeURIComponent(ingredient)}`,
  });
  return out;
}
