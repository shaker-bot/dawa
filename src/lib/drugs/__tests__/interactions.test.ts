import fixtures from '../__fixtures__/profiles.json';
import {
  classifyNear,
  excerptAround,
  findInteractions,
  type Finding,
  matchTermsFor,
  type MedForCheck,
} from '../interactions';
import type { DrugProfile } from '../types';

const profiles = fixtures as unknown as Record<string, DrugProfile>;

function med(id: keyof typeof fixtures): MedForCheck {
  return { id, name: id, profile: profiles[id] };
}

function pair(findings: Finding[], a: string, b: string, kind = 'label'): Finding | undefined {
  return findings.find((f) => f.kind === kind && f.medIds.includes(a) && f.medIds.includes(b));
}

describe('findInteractions with real FDA label data', () => {
  it('flags warfarin with aspirin from both labels', () => {
    const findings = findInteractions([med('warfarin'), med('aspirin')]);
    const finding = pair(findings, 'warfarin', 'aspirin');
    expect(finding?.strength).toBe('caution');
    expect(finding?.evidence.map((e) => e.labelMedId).sort()).toEqual(['aspirin', 'warfarin']);
    const fromWarfarin = finding!.evidence.find((e) => e.labelMedId === 'warfarin')!;
    const ex = fromWarfarin.excerpts[0];
    expect(ex.text.slice(ex.matchStart, ex.matchEnd).toLowerCase()).toBe('aspirin');
    expect(fromWarfarin.excerpts[0].text).toMatch(/Risk of Bleeding/);
  });

  it('reads the row for this drug in a flattened table, not a neighbouring "Contraindicated"', () => {
    const findings = findInteractions([med('lipitor'), med('clarithromycin')]);
    const finding = pair(findings, 'lipitor', 'clarithromycin');
    expect(finding?.strength).toBe('caution');
    const fromLipitor = finding!.evidence.find((e) => e.labelMedId === 'lipitor')!;
    expect(fromLipitor.excerpts[0].text).toMatch(/do not exceed LIPITOR 20 mg/);
  });

  it('flags two products with the same ingredient', () => {
    const findings = findInteractions([med('tylenol'), med('tylenol pm')]);
    const dup = findings.find((f) => f.kind === 'duplicate-ingredient');
    expect(dup?.summary).toMatch(/Both contain acetaminophen/);
  });

  it('flags two medicines in the same class', () => {
    const findings = findInteractions([med('advil'), med('aspirin')]);
    const same = findings.find((f) => f.kind === 'same-class');
    expect(same?.summary).toMatch(/Both are NSAIDs/);
  });

  it('matches a class name in label text and says why', () => {
    const findings = findInteractions([med('lisinopril'), med('advil')]);
    const finding = pair(findings, 'lisinopril', 'advil');
    expect(finding?.summary).toBe('The Lisinopril label mentions "NSAIDS" (advil is an NSAID).');
    expect(finding?.evidence[0].excerpts[0].matchKind).toBe('class');
  });

  it('reports a studied combination with no effect as such', () => {
    const finding = pair(findInteractions([med('metformin'), med('advil')]), 'metformin', 'advil');
    expect(finding?.strength).toBe('no-effect');
  });

  it('does not treat "hypoglycemic agents" as metformin', () => {
    expect(pair(findInteractions([med('clarithromycin'), med('metformin')]), 'clarithromycin', 'metformin')).toBeUndefined();
  });

  it('matches a typed-in item by name', () => {
    const findings = findInteractions([med('lipitor'), { id: 'gj', name: 'Grapefruit juice', profile: null }]);
    expect(pair(findings, 'lipitor', 'gj')?.summary).toMatch(/grapefruit juice/);
  });

  it('flags a recorded allergy by class', () => {
    const amoxicillin: DrugProfile = {
      key: '723',
      name: 'amoxicillin',
      ingredients: [{ rxcui: '723', name: 'amoxicillin' }],
      brandNames: [],
      classes: ['Penicillin-class Antibacterial'],
      mechanisms: [],
      label: null,
      fetchedAt: new Date().toISOString(),
    };
    const findings = findInteractions([{ id: 'amox', name: 'Amoxicillin', profile: amoxicillin }], ['Penicillin']);
    expect(findings[0]).toMatchObject({ kind: 'allergy', strength: 'avoid', medIds: ['amox'] });
  });

  it('sorts stronger findings first', () => {
    const findings = findInteractions(Object.keys(fixtures).map((k) => med(k as keyof typeof fixtures)));
    const ranks = findings.map((f) => ({ avoid: 3, caution: 2, mentioned: 1, 'no-effect': 0 })[f.strength]);
    expect([...ranks].sort((a, b) => b - a)).toEqual(ranks);
  });
});

describe('salt forms', () => {
  it("does not match a supplement against the label's own salt name", () => {
    const losartan: DrugProfile = {
      key: '52175',
      name: 'losartan',
      ingredients: [{ name: 'losartan' }],
      brandNames: [],
      classes: [],
      mechanisms: [],
      label: {
        setId: 'x',
        title: 'Losartan Potassium',
        kind: 'rx',
        sideEffectSections: [],
        interactionSections: [{ key: 'drug_interactions', title: 'Drug interactions', text: 'Losartan potassium tablets may be taken with food.' }],
        dailyMedUrl: 'https://example.org',
      },
      fetchedAt: new Date().toISOString(),
    };
    const findings = findInteractions([
      { id: 'l', name: 'Losartan', profile: losartan },
      { id: 'k', name: 'Potassium', profile: null },
    ]);
    expect(findings).toEqual([]);
  });
});

describe('matchTermsFor', () => {
  it('expands classes and enzyme mechanisms into label wording', () => {
    const terms = matchTermsFor('clarithromycin', profiles.clarithromycin).map((t) => t.term);
    expect(terms).toEqual(expect.arrayContaining(['clarithromycin', 'macrolides', 'cyp3a4 inhibitors', 'inhibitors of cyp3a4']));
    const nsaid = matchTermsFor('advil', profiles.advil).map((t) => t.term);
    expect(nsaid).toEqual(expect.arrayContaining(['ibuprofen', 'nsaids', 'nonsteroidal anti-inflammatory']));
  });
});

describe('excerptAround', () => {
  const text = 'First sentence here. Rifampin: May reduce atorvastatin levels. Digoxin: May increase digoxin levels.';
  it('returns the sentence with the match position', () => {
    const start = text.indexOf('Rifampin');
    const ex = excerptAround(text, start, start + 'Rifampin'.length);
    expect(ex.text.slice(ex.matchStart, ex.matchEnd)).toBe('Rifampin');
  });

  it('does not end a sentence at "e.g."', () => {
    const t = 'Reduce the dose of protein-bound drugs (e.g. warfarin) as warranted. Next.';
    const start = t.indexOf('warfarin');
    expect(excerptAround(t, start, start + 8).text).toBe(
      'Reduce the dose of protein-bound drugs (e.g. warfarin) as warranted.',
    );
  });
});

describe('classifyNear', () => {
  it('uses the closest wording cue', () => {
    const t = 'Simvastatin: Contraindicated. Clarithromycin raises exposure of these drugs Atorvastatin: Use With Caution';
    const start = t.indexOf('Atorvastatin');
    expect(classifyNear(t, start, start + 12)).toBe('caution');
  });

  it('recognizes "no clinically significant effect"', () => {
    const t = 'LIPITOR had no clinically significant effect on prothrombin time in patients receiving warfarin.';
    const start = t.indexOf('warfarin');
    expect(classifyNear(t, start, start + 8)).toBe('no-effect');
  });
});
