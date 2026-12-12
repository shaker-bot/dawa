/** A drug concept from RxNorm (an ingredient, a brand, or an exact product). */
export interface DrugConcept {
  rxcui: string;
  name: string;
  /** RxNorm term type, e.g. IN (ingredient), BN (brand), SCD (generic product), SBD (branded product). */
  tty?: string;
}

export interface Ingredient {
  rxcui?: string;
  name: string;
}

export type LabelKind = 'rx' | 'otc' | 'other';

/** A section of label text that can mention other drugs. */
export interface LabelSection {
  /** Machine key from openFDA, e.g. "drug_interactions". */
  key: string;
  /** Human heading, e.g. "Drug interactions". */
  title: string;
  text: string;
}

/** The parts of an FDA drug label the app shows and checks. */
export interface LabelSummary {
  setId: string;
  /** Brand name when the label has one, otherwise the generic name. */
  title: string;
  genericName?: string;
  kind: LabelKind;
  manufacturer?: string;
  effectiveDate?: string;
  boxedWarning?: string;
  /** The "most common adverse reactions" sentence, when the label has one. */
  commonSideEffects?: string;
  /** Sections shown under "Side effects & warnings", in display order. */
  sideEffectSections: LabelSection[];
  /** Sections searched for mentions of other drugs. */
  interactionSections: LabelSection[];
  dailyMedUrl: string;
}

/** Everything the app knows about one medicine, cached on the device. */
export interface DrugProfile {
  /** RxCUI when known, otherwise "custom:<lowercased name>". */
  key: string;
  rxcui?: string;
  name: string;
  ingredients: Ingredient[];
  brandNames: string[];
  /** FDA established pharmacologic classes, e.g. "Nonsteroidal Anti-inflammatory Drug". */
  classes: string[];
  /** FDA mechanism-of-action classes, e.g. "Cytochrome P450 3A4 Inhibitors". */
  mechanisms: string[];
  label: LabelSummary | null;
  fetchedAt: string;
  /** Lookups that failed (network, rate limit); the profile is retried sooner when set. */
  errors?: string[];
}
