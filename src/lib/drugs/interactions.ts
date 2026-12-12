import { classTerms, mechanismWording, shortClassName } from './classes';
import type { DrugProfile, LabelSection } from './types';

/**
 * How strongly the label wording reads where another medicine is mentioned. This describes the
 * wording only: it is not a clinical severity rating.
 */
export type Strength = 'avoid' | 'caution' | 'mentioned' | 'no-effect';

export const STRENGTH_RANK: Record<Strength, number> = { avoid: 3, caution: 2, mentioned: 1, 'no-effect': 0 };

export type MatchKind = 'ingredient' | 'brand' | 'class' | 'mechanism' | 'name';

export interface MatchTerm {
  term: string;
  kind: MatchKind;
  /** Plain-language description of why this term applies, e.g. "NSAID" or "CYP3A4 inhibitor". */
  via: string;
}

export interface Excerpt {
  sectionTitle: string;
  text: string;
  /** Position of the matched words inside `text`, for highlighting. */
  matchStart: number;
  matchEnd: number;
  /** Whether the label named the medicine itself or only its class or mechanism. */
  matchKind: MatchKind;
  /** The phrase that applied: the ingredient, or the class or mechanism in plain words. */
  matchVia: string;
  strength: Strength;
}

export interface LabelEvidence {
  /** The medicine whose label has the mention. */
  labelMedId: string;
  labelTitle: string;
  labelUrl: string;
  /** The medicine that the label mentions (by name, brand, class or mechanism). */
  mentionedMedId: string;
  matches: MatchTerm[];
  excerpts: Excerpt[];
  strength: Strength;
}

export type FindingKind = 'label' | 'duplicate-ingredient' | 'same-class' | 'allergy';

export interface Finding {
  id: string;
  kind: FindingKind;
  strength: Strength;
  medIds: string[];
  title: string;
  summary: string;
  evidence: LabelEvidence[];
}

export interface MedForCheck {
  id: string;
  name: string;
  profile: DrugProfile | null;
}

const SALT_WORDS = [
  'sodium',
  'potassium',
  'calcium',
  'magnesium',
  'hydrochloride',
  'hcl',
  'hydrobromide',
  'bromide',
  'chloride',
  'maleate',
  'besylate',
  'mesylate',
  'succinate',
  'tartrate',
  'citrate',
  'sulfate',
  'phosphate',
  'acetate',
  'fumarate',
  'trihydrate',
  'dihydrate',
  'monohydrate',
  'anhydrous',
];

const AVOID_RE =
  /\b(contraindicated|contraindication|do not (use|take|combine|coadminister)|must not|should not be (used|taken|given|coadministered|combined)|avoid(ed|ing)?|not recommended)\b/;
const NO_EFFECT_RE =
  /\b(no clinically (significant|relevant|meaningful|important)|not clinically (significant|relevant|meaningful)|did not (significantly |meaningfully )?(affect|alter|change|increase|decrease|influence)|had no (significant |clinically significant |meaningful )?(effect|influence)|no (significant |meaningful )?(effect|change|interaction)s? (on|was|were|between)|no (clinically significant )?pharmacokinetic interaction|(was|were) not (significantly |meaningfully )?(affected|altered|changed)|no dose adjustment)\b/;
const CAUTION_RE =
  /\b(risk|bleeding|serious|fatal|life-threatening|toxicity|toxic|monitor(ing)?|caution|reduce the dose|dose adjustment|adjust(ment)? (the )?dos|do not exceed|not exceed|limit|ask a (doctor|pharmacist)|increase[sd]?|increasing|decrease[sd]?|decreasing|reduce[sd]?|elevat\w*|potentiat\w*|enhance[sd]?|inhibit\w*|prolong\w*|exposure|plasma (levels?|concentrations?))\b/;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Lowercases and straightens quotes without changing string length, so indexes still line up. */
export function normalizeForMatch(text: string): string {
  const out: string[] = new Array(text.length);
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '\u2018' || c === '\u2019' || c === '\u201B' || c === '\u2032' || c === '`') out[i] = "'";
    else if (c === '\u201C' || c === '\u201D') out[i] = '"';
    else {
      const lower = c.toLowerCase();
      out[i] = lower.length === 1 ? lower : c;
    }
  }
  return out.join('');
}

/** A term becomes a pattern where spaces and hyphens are interchangeable ("non-steroidal" = "nonsteroidal"). */
function termPattern(term: string): string {
  return normalizeForMatch(term)
    .trim()
    .split(/[\s-]+/)
    .map(escapeRegExp)
    .join('[\\s-]*');
}

/** Every phrase that a label could use to refer to this medicine. */
export function matchTermsFor(name: string, profile: DrugProfile | null): MatchTerm[] {
  const terms: MatchTerm[] = [];
  const add = (term: string, kind: MatchKind, via: string) => {
    const t = term.trim().toLowerCase();
    if (t.length < 3 || terms.some((x) => x.term === t)) return;
    terms.push({ term: t, kind, via });
  };

  if (!profile) {
    add(name, 'name', name);
    return terms;
  }
  for (const ing of profile.ingredients) add(ing.name, 'ingredient', ing.name);
  for (const brand of profile.brandNames) if (brand.length >= 4) add(brand, 'brand', brand);
  for (const cls of profile.classes) {
    const short = shortClassName(cls);
    for (const t of classTerms(cls)) add(t, 'class', short);
  }
  for (const mech of profile.mechanisms) {
    const wording = mechanismWording(mech);
    if (wording) for (const t of wording.terms) add(t, 'mechanism', wording.short);
  }
  if (profile.ingredients.length === 0) add(name, 'name', name);
  return terms;
}

/** Wording strength of a whole passage. "Avoid" outranks "no effect", which outranks general effect words. */
export function classifyStrength(text: string): Strength {
  const t = normalizeForMatch(text);
  if (AVOID_RE.test(t)) return 'avoid';
  if (NO_EFFECT_RE.test(t)) return 'no-effect';
  if (CAUTION_RE.test(t)) return 'caution';
  return 'mentioned';
}

const CUES: [Strength, RegExp][] = [
  ['avoid', new RegExp(AVOID_RE.source, 'g')],
  ['no-effect', new RegExp(NO_EFFECT_RE.source, 'g')],
  ['caution', new RegExp(CAUTION_RE.source, 'g')],
];
const CUE_REACH = 200;

/**
 * Wording strength for one mention: the cue word closest to the mention wins. Labels flatten
 * tables into run-on text ("Simvastatin Contraindicated ... Atorvastatin Use With Caution"), so the
 * nearest cue describes the mentioned drug better than any cue in the same "sentence".
 */
export function classifyNear(text: string, matchStart: number, matchEnd: number): Strength {
  const t = normalizeForMatch(text);
  let best: { strength: Strength; distance: number } | null = null;
  for (const [strength, re] of CUES) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(t)) !== null) {
      const s = m.index;
      const e = s + m[0].length;
      const distance = e <= matchStart ? matchStart - e : s >= matchEnd ? s - matchEnd : 0;
      if (
        distance <= CUE_REACH &&
        (!best || distance < best.distance || (distance === best.distance && STRENGTH_RANK[strength] > STRENGTH_RANK[best.strength]))
      ) {
        best = { strength, distance };
      }
      if (re.lastIndex === m.index) re.lastIndex++;
    }
  }
  return best?.strength ?? 'mentioned';
}

export function otcSectionStrength(sectionKey: string): Strength {
  return sectionKey === 'do_not_use' ? 'avoid' : 'caution';
}

function isDirect(kind: MatchKind): boolean {
  return kind === 'ingredient' || kind === 'brand' || kind === 'name';
}

function isBoundary(text: string, i: number): boolean {
  // A sentence ends at ". " (but not "e.g. " or "vs. "), at a bullet, or at a semicolon list break.
  const ch = text[i];
  if (ch === '•') return true;
  if (ch === '.' && (i + 1 >= text.length || text[i + 1] === ' ')) {
    const before = text.slice(Math.max(0, i - 4), i).toLowerCase();
    return !/(e\.g|i\.e|\bvs|\bdr|\bst)$/.test(before);
  }
  return false;
}

const EXCERPT_REACH = 180;

/** The sentence around a match, cut to a readable length. */
export function excerptAround(text: string, start: number, end: number): Omit<Excerpt, 'sectionTitle' | 'strength' | 'matchKind' | 'matchVia'> {
  let from = Math.max(0, start - EXCERPT_REACH);
  let cutFront = from > 0;
  for (let i = start - 1; i >= Math.max(0, start - EXCERPT_REACH); i--) {
    if (isBoundary(text, i)) {
      from = i + 1;
      cutFront = false;
      // A mention right at the start of a short sentence ("Examples: aspirin, ...") needs the
      // sentence before it for context.
      if (start - from >= 40) break;
    }
  }
  if (cutFront) {
    const space = text.indexOf(' ', from);
    if (space > -1 && space < start) from = space + 1;
  }

  let to = Math.min(text.length, end + EXCERPT_REACH);
  let cutBack = to < text.length;
  for (let i = end; i < Math.min(text.length, end + EXCERPT_REACH); i++) {
    if (isBoundary(text, i)) {
      to = text[i] === '.' ? i + 1 : i;
      cutBack = false;
      break;
    }
  }
  if (cutBack) {
    const space = text.lastIndexOf(' ', to);
    if (space > end) to = space;
  }

  const raw = text.slice(from, to);
  const lead = raw.length - raw.trimStart().length;
  let body = raw.trim();
  let matchStart = start - from - lead;
  if (cutFront) {
    body = `… ${body}`;
    matchStart += 2;
  }
  if (cutBack) body = `${body} …`;
  return { text: body, matchStart, matchEnd: matchStart + (end - start) };
}

interface CompiledTerms {
  regex: RegExp;
  terms: MatchTerm[];
}

function compileTerms(terms: MatchTerm[]): CompiledTerms | null {
  if (terms.length === 0) return null;
  // Longest first, so "selective serotonin reuptake inhibitors" wins over "serotonin reuptake inhibitor".
  const ordered = [...terms].sort((a, b) => b.term.length - a.term.length);
  const alternatives = ordered.map((t) => `(${termPattern(t.term)})`).join('|');
  return { regex: new RegExp(`(?:^|[^a-z0-9])(?:${alternatives})(?![a-z0-9])`, 'g'), terms: ordered };
}

/** Blanks out this label's own salt forms ("atorvastatin calcium") so they do not match a calcium supplement. */
function maskOwnSalts(normalized: string, profile: DrugProfile): string {
  let masked = normalized;
  for (const ing of profile.ingredients) {
    const pattern = new RegExp(
      `(${termPattern(ing.name)})((?:[\\s-]+(?:${SALT_WORDS.join('|')}))+)(?![a-z0-9])`,
      'g',
    );
    masked = masked.replace(pattern, (_m, base: string, salts: string) => base + ' '.repeat(salts.length));
  }
  return masked;
}

interface PreparedSection {
  section: LabelSection;
  normalized: string;
}

function prepareSections(profile: DrugProfile): PreparedSection[] {
  return (profile.label?.interactionSections ?? []).map((section) => ({
    section,
    normalized: maskOwnSalts(normalizeForMatch(section.text), profile),
  }));
}

const MAX_EXCERPTS = 3;

function findMentions(
  labelMed: MedForCheck,
  sections: PreparedSection[],
  other: MedForCheck,
  otherTerms: MatchTerm[],
): LabelEvidence | null {
  const label = labelMed.profile?.label;
  if (!label || sections.length === 0) return null;
  const ownNames = new Set(
    [...(labelMed.profile?.ingredients ?? []).map((i) => i.name.toLowerCase()), labelMed.name.toLowerCase()],
  );
  // A shared ingredient is reported as a duplicate, not as the label mentioning itself.
  const usable = otherTerms.filter((t) => !ownNames.has(t.term));
  const compiled = compileTerms(usable);
  if (!compiled) return null;

  // OTC labels are bullet lists flattened without punctuation, so word proximity is unreliable;
  // their section headings ("Do not use", "Ask a doctor or pharmacist") say how strong a mention is.
  const otc = label.kind === 'otc';
  const excerpts: (Excerpt & { order: number })[] = [];
  const matched = new Map<string, MatchTerm>();
  sections.forEach(({ section, normalized }, sectionIndex) => {
    compiled.regex.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = compiled.regex.exec(normalized)) !== null) {
      const groupIndex = m.slice(1).findIndex((g) => g !== undefined);
      if (groupIndex < 0) continue;
      const term = compiled.terms[groupIndex];
      const matchedText = m[groupIndex + 1];
      const start = m.index + m[0].length - matchedText.length;
      const end = start + matchedText.length;
      matched.set(term.term, term);
      const ex = excerptAround(section.text, start, end);
      if (!excerpts.some((e) => e.text === ex.text)) {
        excerpts.push({
          ...ex,
          sectionTitle: section.title,
          matchKind: term.kind,
          matchVia: term.via,
          strength: otc ? otcSectionStrength(section.key) : classifyNear(ex.text, ex.matchStart, ex.matchEnd),
          order: sectionIndex * 1e6 + start,
        });
      }
      if (compiled.regex.lastIndex === m.index) compiled.regex.lastIndex++;
    }
  });
  if (excerpts.length === 0) return null;

  // Passages that name the medicine itself come before class-level ones, then stronger wording first.
  excerpts.sort(
    (a, b) =>
      Number(isDirect(b.matchKind)) - Number(isDirect(a.matchKind)) ||
      STRENGTH_RANK[b.strength] - STRENGTH_RANK[a.strength] ||
      a.order - b.order,
  );
  const top = excerpts.slice(0, MAX_EXCERPTS).map(({ order: _order, ...e }) => e);
  const meaningful = excerpts.filter((e) => e.strength !== 'no-effect');
  const strength: Strength =
    meaningful.length === 0 ? 'no-effect' : meaningful.reduce<Strength>((s, e) => (STRENGTH_RANK[e.strength] > STRENGTH_RANK[s] ? e.strength : s), 'mentioned');

  // A generic product's label belongs to whichever manufacturer openFDA returned, so it is
  // named by its generic name rather than that manufacturer's brand.
  const branded = (labelMed.profile?.brandNames.length ?? 0) > 0;
  return {
    labelMedId: labelMed.id,
    labelTitle: branded ? label.title : (label.genericName ?? label.title),
    labelUrl: label.dailyMedUrl,
    mentionedMedId: other.id,
    matches: [...matched.values()],
    excerpts: top,
    strength,
  };
}

export function withArticle(noun: string): string {
  return `${/^[aeiou]|^(nsaid|ssri|snri|maoi|h2|arb\b)/i.test(noun) ? 'an' : 'a'} ${noun}`;
}

function describeMatch(other: MedForCheck, evidence: LabelEvidence): string {
  const direct = evidence.matches.find((m) => isDirect(m.kind));
  if (direct) return direct.term;
  const first = evidence.excerpts[0];
  const wording = first ? first.text.slice(first.matchStart, first.matchEnd) : evidence.matches[0].term;
  const via = first?.matchVia ?? evidence.matches[0].via;
  return `"${wording}" (${other.name} is ${withArticle(via)})`;
}

function maxStrength(values: Strength[]): Strength {
  return values.reduce<Strength>((s, v) => (STRENGTH_RANK[v] > STRENGTH_RANK[s] ? v : s), 'no-effect');
}

function pairId(kind: string, ids: string[]): string {
  return `${kind}:${[...ids].sort().join('+')}`;
}

/**
 * Checks one person's medicines against each other using FDA label text:
 * - each label's interaction sections are searched for the other medicines' ingredients, brand
 *   names, pharmacologic classes and enzyme mechanisms;
 * - two medicines with the same ingredient are flagged (a common cause of accidental double doses);
 * - two medicines in the same pharmacologic class are flagged;
 * - a medicine matching a recorded allergy is flagged.
 *
 * This finds what labels mention. It cannot prove that two medicines are safe together.
 */
export function findInteractions(meds: MedForCheck[], allergies: string[] = []): Finding[] {
  const findings: Finding[] = [];
  const termsById = new Map(meds.map((m) => [m.id, matchTermsFor(m.name, m.profile)]));
  const sectionsById = new Map(meds.map((m) => [m.id, m.profile ? prepareSections(m.profile) : []]));

  // Label mentions, one finding per pair of medicines with evidence from either label.
  for (let i = 0; i < meds.length; i++) {
    for (let j = i + 1; j < meds.length; j++) {
      const a = meds[i];
      const b = meds[j];
      const evidence = [
        findMentions(a, sectionsById.get(a.id)!, b, termsById.get(b.id)!),
        findMentions(b, sectionsById.get(b.id)!, a, termsById.get(a.id)!),
      ].filter((e): e is LabelEvidence => e !== null);
      if (evidence.length === 0) continue;
      const summary = evidence
        .map((e) => {
          const mentioned = e.mentionedMedId === a.id ? a : b;
          return `The ${e.labelTitle} label mentions ${describeMatch(mentioned, e)}.`;
        })
        .join(' ');
      findings.push({
        id: pairId('label', [a.id, b.id]),
        kind: 'label',
        strength: maxStrength(evidence.map((e) => e.strength)),
        medIds: [a.id, b.id],
        title: `${a.name} + ${b.name}`,
        summary,
        evidence,
      });
    }
  }

  // Same ingredient in more than one medicine.
  const byIngredient = new Map<string, MedForCheck[]>();
  for (const med of meds) {
    const names = new Set((med.profile?.ingredients ?? [{ name: med.name.toLowerCase() }]).map((i) => i.name.toLowerCase()));
    for (const name of names) byIngredient.set(name, [...(byIngredient.get(name) ?? []), med]);
  }
  for (const [ingredient, group] of byIngredient) {
    if (group.length < 2) continue;
    findings.push({
      id: pairId(`dup:${ingredient}`, group.map((m) => m.id)),
      kind: 'duplicate-ingredient',
      strength: 'caution',
      medIds: group.map((m) => m.id),
      title: group.map((m) => m.name).join(' + '),
      summary: `${group.length === 2 ? 'Both contain' : 'These all contain'} ${ingredient}. Taking them together can add up to a double dose. Check that this is intended.`,
      evidence: [],
    });
  }

  // Same pharmacologic class, when the medicines do not already share an ingredient.
  const byClass = new Map<string, MedForCheck[]>();
  for (const med of meds) {
    for (const cls of med.profile?.classes ?? []) byClass.set(cls, [...(byClass.get(cls) ?? []), med]);
  }
  for (const [cls, group] of byClass) {
    if (group.length < 2) continue;
    const shareIngredient = [...byIngredient.values()].some(
      (g) => g.length >= 2 && group.every((m) => g.includes(m)),
    );
    if (shareIngredient) continue;
    const short = shortClassName(cls);
    findings.push({
      id: pairId(`class:${cls}`, group.map((m) => m.id)),
      kind: 'same-class',
      strength: 'caution',
      medIds: group.map((m) => m.id),
      title: group.map((m) => m.name).join(' + '),
      summary: `${group.length === 2 ? 'Both are' : 'These are all'} ${short.endsWith('s') ? short : `${short}s`} (${cls}). Medicines from the same class can add up side effects. Check that this is intended.`,
      evidence: [],
    });
  }

  // Recorded allergies.
  for (const allergy of allergies.map((a) => a.trim()).filter((a) => a.length >= 3)) {
    const allergyRe = new RegExp(`(?:^|[^a-z0-9])${termPattern(allergy)}s?(?![a-z0-9])`);
    for (const med of meds) {
      const terms = termsById.get(med.id) ?? [];
      const hit = [med.name, ...terms.map((t) => t.term), ...(med.profile?.classes ?? [])].find((t) =>
        allergyRe.test(normalizeForMatch(t)),
      );
      if (!hit) continue;
      findings.push({
        id: pairId(`allergy:${allergy.toLowerCase()}`, [med.id]),
        kind: 'allergy',
        strength: 'avoid',
        medIds: [med.id],
        title: `${med.name}: allergy to ${allergy}`,
        summary: `${med.name} matches the recorded allergy "${allergy}" (${hit}). Confirm with a pharmacist before giving it.`,
        evidence: [],
      });
    }
  }

  const kindOrder: Record<FindingKind, number> = { allergy: 0, 'duplicate-ingredient': 1, label: 2, 'same-class': 3 };
  return findings.sort(
    (x, y) => STRENGTH_RANK[y.strength] - STRENGTH_RANK[x.strength] || kindOrder[x.kind] - kindOrder[y.kind],
  );
}
