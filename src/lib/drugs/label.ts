import type { LabelKind, LabelSection, LabelSummary } from './types';

/** The subset of an openFDA drug label record that the app reads. Every text field is an array of strings. */
export interface OpenFdaLabel {
  set_id?: string;
  id?: string;
  effective_time?: string;
  openfda?: {
    brand_name?: string[];
    generic_name?: string[];
    manufacturer_name?: string[];
    product_type?: string[];
    rxcui?: string[];
    substance_name?: string[];
  };
  [section: string]: unknown;
}

const MAX_DISPLAY_CHARS = 12000;
const MAX_MATCH_CHARS = 40000;

/** Display order and headings for the "side effects & warnings" view. */
const RX_SIDE_EFFECT_SECTIONS: [string, string][] = [
  ['adverse_reactions', 'Side effects'],
  ['warnings_and_cautions', 'Warnings and precautions'],
  ['warnings', 'Warnings'],
  ['contraindications', 'Do not use if'],
];

const OTC_SIDE_EFFECT_SECTIONS: [string, string][] = [
  ['warnings', 'Warnings'],
  ['do_not_use', 'Do not use'],
  ['ask_doctor', 'Ask a doctor before use if'],
  ['ask_doctor_or_pharmacist', 'Ask a doctor or pharmacist before use if'],
  ['when_using', 'When using this product'],
  ['stop_use', 'Stop use and ask a doctor if'],
];

/** Sections searched for mentions of other medicines. */
const RX_INTERACTION_SECTIONS: [string, string][] = [
  ['drug_interactions', 'Drug interactions'],
  ['contraindications', 'Contraindications'],
  ['boxed_warning', 'Boxed warning'],
];

/** Older labels (before the 2006 format) keep interactions inside "precautions". */
const RX_FALLBACK_INTERACTION_SECTIONS: [string, string][] = [
  ['precautions', 'Precautions'],
  ['warnings', 'Warnings'],
];

const OTC_INTERACTION_SECTIONS: [string, string][] = [
  ['do_not_use', 'Do not use'],
  ['ask_doctor_or_pharmacist', 'Ask a doctor or pharmacist before use if'],
  ['ask_doctor', 'Ask a doctor before use if'],
  ['warnings', 'Warnings'],
  ['when_using', 'When using this product'],
];

/**
 * Normalizes label text: removes invisible characters, cross-references such as "( 6.1 )" or
 * "[see Warnings and Precautions (5.1)]", the leading section number and heading
 * ("7 DRUG INTERACTIONS"), and a heading that the source repeats ("Do not use Do not use ...").
 */
export function cleanLabelText(raw: string): string {
  let text = raw
    .replace(/[​‌‍﻿­]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  text = text
    .replace(/\s*\[\s*see [^\]]*\]/gi, '')
    .replace(/\s*\(\s*\d+(?:\.\d+)*(?:\s*,\s*\d+(?:\.\d+)*)*\s*\)/g, '')
    .replace(/\s+([.,;:])/g, '$1');
  text = text.replace(/^\d{1,2}\s+[A-Z][A-Z &,/-]*[A-Z]\s+(?=[A-Z•])/, '');
  return removeRepeatedHeading(text).trim();
}

function removeRepeatedHeading(text: string): string {
  const words = text.split(' ');
  for (let n = Math.min(10, Math.floor(words.length / 2)); n >= 1; n--) {
    const head = words.slice(0, n).join(' ').toLowerCase();
    const next = words.slice(n, 2 * n).join(' ').toLowerCase();
    if (head === next) return words.slice(n).join(' ');
  }
  return text;
}

const BOXED_WARNING_BOILERPLATE = /\s*See full prescribing information for complete boxed warning\.?/gi;

/** A full stop here does not end a sentence. Missing a real sentence end is harmless: less is compared. */
const ABBREVIATION_BEFORE_BREAK = /(?:\b(?:e\.g|i\.e|vs|etc|approx|Dr|No|St)|\b[A-Z])\.$/;

function splitSentences(text: string): string[] {
  const sentences: string[] = [];
  let start = 0;
  for (const match of text.matchAll(/[.!?]\s+(?=[A-Z•"“(\[])/g)) {
    const end = (match.index ?? 0) + 1;
    if (ABBREVIATION_BEFORE_BREAK.test(text.slice(start, end))) continue;
    sentences.push(text.slice(start, end));
    start = end + match[0].length - 1;
  }
  if (start < text.length) sentences.push(text.slice(start));
  return sentences;
}

/**
 * openFDA often puts both the "highlights" copy and the full copy of a boxed warning in the one
 * field. Drops the pointer sentence between them and every sentence that already appeared (compared
 * without regard to case and spacing), keeping first occurrences in order. What remains is the
 * label's own wording, untouched.
 */
export function cleanBoxedWarning(text: string): string {
  const withoutBoilerplate = text.replace(BOXED_WARNING_BOILERPLATE, '').replace(/\s+/g, ' ').trim();
  const seen = new Set<string>();
  const kept: string[] = [];
  for (const sentence of splitSentences(withoutBoilerplate)) {
    const key = sentence.replace(/\s+/g, ' ').trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    kept.push(sentence.trim());
  }
  return kept.join(' ');
}

export function sectionText(label: OpenFdaLabel, key: string): string | undefined {
  const value = label[key];
  if (!Array.isArray(value)) return undefined;
  const joined = value.filter((v): v is string => typeof v === 'string').join(' ');
  let cleaned = cleanLabelText(joined);
  if (key === 'boxed_warning') cleaned = cleanBoxedWarning(cleaned);
  return cleaned.length > 0 ? cleaned : undefined;
}

export function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.lastIndexOf(' ', max);
  return `${text.slice(0, cut > 0 ? cut : max)} …`;
}

export function labelKind(label: OpenFdaLabel): LabelKind {
  const type = label.openfda?.product_type?.[0]?.toUpperCase() ?? '';
  if (type.includes('PRESCRIPTION')) return 'rx';
  if (type.includes('OTC')) return 'otc';
  if (label.do_not_use || label.ask_doctor || label.stop_use) return 'otc';
  if (label.adverse_reactions || label.drug_interactions) return 'rx';
  return 'other';
}

const KEEP_CASE: Record<string, string> = {
  hcl: 'HCl',
  er: 'ER',
  xr: 'XR',
  sr: 'SR',
  dr: 'DR',
  ec: 'EC',
  pm: 'PM',
  usp: 'USP',
  odt: 'ODT',
};

function titleCase(value: string): string {
  if (value !== value.toUpperCase()) return value;
  return value
    .toLowerCase()
    .replace(/(^|[\s(/-])([a-z])/g, (_, sep: string, ch: string) => sep + ch.toUpperCase())
    .replace(/\b([A-Za-z]+)\b/g, (word) => KEEP_CASE[word.toLowerCase()] ?? word);
}

/**
 * Finds the "Most common adverse reactions ... are X, Y and Z." sentence that labels in the
 * current FDA format put at the start of the adverse reactions section.
 */
export function extractCommonSideEffects(adverseReactions: string | undefined): string | undefined {
  if (!adverseReactions) return undefined;
  const patterns = [
    /(?:the )?most (?:common(?:ly reported)?|frequent(?:ly reported)?) adverse (?:reactions?|events?)/gi,
    // Some generic labels drop the "most": "Common adverse reactions (events 2% greater than placebo) by use: ..."
    /(?:^|[.•:]\s+)(Common adverse (?:reactions?|events?))/g,
  ];
  for (const pattern of patterns) {
    for (const match of adverseReactions.matchAll(pattern)) {
      const start = (match.index ?? 0) + (match[0].length - (match[1] ?? match[0]).length);
      // Table captions ("Table 9: Most Common Adverse Reactions (>5.0 Percent) in ...") are not sentences.
      if (/table\s+\d+\s*:?\s*$/i.test(adverseReactions.slice(Math.max(0, start - 12), start))) continue;
      const rest = adverseReactions.slice(start);
      // A full stop followed by a capital letter or bullet ends the sentence ("e.g." and "≥2.5%"
      // do not); so does the "To report SUSPECTED ADVERSE REACTIONS" line that labels append.
      const stop = /\.(?=\s+(?:[A-Z•]|$))|\.$|\s+To report\b/.exec(rest);
      let sentence = (stop ? rest.slice(0, stop.index + (stop[0].startsWith('.') ? 1 : 0)) : rest.slice(0, 500)).trim();
      if (!/\b(are|were|include[sd]?|is)\b|:/i.test(sentence.slice(20))) continue;
      if (sentence.length < 30 || sentence.length > 700) continue;
      if (!sentence.endsWith('.')) sentence += '.';
      return sentence.charAt(0).toUpperCase() + sentence.slice(1);
    }
  }
  return undefined;
}

function collectSections(label: OpenFdaLabel, spec: [string, string][], max: number): LabelSection[] {
  const sections: LabelSection[] = [];
  for (const [key, title] of spec) {
    const text = sectionText(label, key);
    if (text) sections.push({ key, title, text: truncate(text, max) });
  }
  return sections;
}

export function dailyMedUrl(setId: string): string {
  return `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=${encodeURIComponent(setId)}`;
}

/** Converts an openFDA label record into what the app stores and shows. */
export function summarizeLabel(label: OpenFdaLabel): LabelSummary {
  const kind = labelKind(label);
  const setId = label.set_id ?? label.id ?? '';
  const brand = label.openfda?.brand_name?.[0];
  const generic = label.openfda?.generic_name?.[0];
  const effective = label.effective_time;

  const sideEffectSpec = kind === 'otc' ? OTC_SIDE_EFFECT_SECTIONS : RX_SIDE_EFFECT_SECTIONS;
  let sideEffectSections = collectSections(label, sideEffectSpec, MAX_DISPLAY_CHARS);
  // Labels in the current format carry both "warnings_and_cautions" and an older "warnings" field.
  if (sideEffectSections.some((s) => s.key === 'warnings_and_cautions')) {
    sideEffectSections = sideEffectSections.filter((s) => s.key !== 'warnings');
  }

  let interactionSections: LabelSection[];
  if (kind === 'otc') {
    interactionSections = collectSections(label, OTC_INTERACTION_SECTIONS, MAX_MATCH_CHARS);
  } else {
    interactionSections = collectSections(label, RX_INTERACTION_SECTIONS, MAX_MATCH_CHARS);
    if (!interactionSections.some((s) => s.key === 'drug_interactions')) {
      interactionSections.push(...collectSections(label, RX_FALLBACK_INTERACTION_SECTIONS, MAX_MATCH_CHARS));
    }
  }

  const adverse = sectionText(label, 'adverse_reactions');

  return {
    setId,
    title: titleCase(brand ?? generic ?? 'Drug label'),
    genericName: generic ? titleCase(generic) : undefined,
    kind,
    manufacturer: label.openfda?.manufacturer_name?.[0],
    effectiveDate:
      effective && /^\d{8}$/.test(effective)
        ? `${effective.slice(0, 4)}-${effective.slice(4, 6)}-${effective.slice(6, 8)}`
        : undefined,
    boxedWarning: (() => {
      const text = sectionText(label, 'boxed_warning');
      return text ? truncate(text, MAX_DISPLAY_CHARS) : undefined;
    })(),
    commonSideEffects: extractCommonSideEffects(adverse),
    sideEffectSections,
    interactionSections,
    dailyMedUrl: dailyMedUrl(setId),
  };
}

/** How useful a label is to the app: favors a label for this exact product that has the sections we read. */
export function scoreLabel(label: OpenFdaLabel, opts: { rxcui?: string; ingredientCount?: number }): number {
  let score = 0;
  if (opts.rxcui && label.openfda?.rxcui?.includes(opts.rxcui)) score += 8;
  if (label.drug_interactions || label.do_not_use || label.ask_doctor_or_pharmacist) score += 4;
  if (label.adverse_reactions || label.warnings) score += 2;
  if (opts.ingredientCount) {
    const generic = label.openfda?.generic_name?.[0] ?? '';
    const parts = generic.split(/,|\/| and /i).filter((p) => p.trim().length > 0).length;
    if (parts === opts.ingredientCount) score += 3;
  }
  // Newer labels break ties.
  const effective = Number(label.effective_time ?? 0);
  if (effective > 0) score += Math.min(effective / 1e8, 0.999);
  return score;
}
