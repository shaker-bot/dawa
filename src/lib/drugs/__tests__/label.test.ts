import advilLabel from '../__fixtures__/label-advil.json';
import lipitorLabel from '../__fixtures__/label-lipitor.json';
import { cleanBoxedWarning, cleanLabelText, extractCommonSideEffects, type OpenFdaLabel, scoreLabel, summarizeLabel } from '../label';

describe('cleanLabelText', () => {
  it('removes section numbers, headings and cross-references', () => {
    expect(cleanLabelText('7 DRUG INTERACTIONS • Digoxin: May increase digoxin plasma levels ( 7.3 ).')).toBe(
      '• Digoxin: May increase digoxin plasma levels.',
    );
    expect(
      cleanLabelText('Myopathy can occur [see Warnings and Precautions (5.1) ] with high doses ( 2.5 , 7.1 ).'),
    ).toBe('Myopathy can occur with high doses.');
  });

  it('drops a heading that the label repeats and invisible characters', () => {
    expect(cleanLabelText('Do not use ​Do not use with any other drug containing acetaminophen')).toBe(
      'Do not use with any other drug containing acetaminophen',
    );
  });
});

describe('cleanBoxedWarning', () => {
  const warning =
    'WARNING: BLEEDING RISK Warfarin sodium can cause major or fatal bleeding. Perform regular monitoring of INR in all treated patients. Drugs, dietary changes, and other factors affect INR levels achieved with warfarin sodium therapy. Instruct patients about prevention measures to minimize risk of bleeding and to report signs and symptoms of bleeding.';
  const repeated = `${warning} WARNING: BLEEDING RISK See full prescribing information for complete boxed warning. ${warning.replace('WARNING: BLEEDING RISK ', '')}`;

  it('keeps one copy of a warning that the label gives twice, without the boilerplate sentence', () => {
    expect(cleanBoxedWarning(repeated)).toBe(warning);
    expect(cleanBoxedWarning(repeated.replace('See full', 'SEE FULL').replace('Perform regular', 'Perform  REGULAR'))).toBe(
      warning.replace('Perform regular', 'Perform REGULAR'),
    );
  });

  it('leaves a warning with no repeats unchanged', () => {
    expect(cleanBoxedWarning(warning)).toBe(warning);
    const abbreviations =
      'WARNING: HEPATOTOXICITY Avoid strong inducers (e.g. Rifampin) in all patients. Avoid strong inhibitors (e.g. Ketoconazole) in all patients.';
    expect(cleanBoxedWarning(abbreviations)).toBe(abbreviations);
  });

  it('drops a partial repeat and keeps new sentences in order', () => {
    expect(cleanBoxedWarning('WARNING: X First point. Second point. WARNING: X First point. Third point.')).toBe(
      'WARNING: X First point. Second point. Third point.',
    );
  });

  it('is applied to the boxed warning in a label summary and in the interaction sections', () => {
    const summary = summarizeLabel({
      openfda: { product_type: ['HUMAN PRESCRIPTION DRUG'] },
      boxed_warning: [repeated],
    } as OpenFdaLabel);
    expect(summary.boxedWarning).toBe(warning);
    expect(summary.interactionSections.find((s) => s.key === 'boxed_warning')?.text).toBe(warning);
  });
});

describe('extractCommonSideEffects', () => {
  it('finds the "most common adverse reactions" sentence', () => {
    const text =
      'The following are described elsewhere. Most common adverse reactions (incidence ≥5%) are nasopharyngitis, arthralgia, and diarrhea. To report SUSPECTED ADVERSE REACTIONS, contact us.';
    expect(extractCommonSideEffects(text)).toBe(
      'Most common adverse reactions (incidence ≥5%) are nasopharyngitis, arthralgia, and diarrhea.',
    );
  });

  it('ends a sentence at the "To report" line when the label omits the full stop', () => {
    const text =
      'Most frequent adverse reactions in clinical trials: abdominal pain, diarrhea, nausea To report SUSPECTED ADVERSE REACTIONS, contact us.';
    expect(extractCommonSideEffects(text)).toBe(
      'Most frequent adverse reactions in clinical trials: abdominal pain, diarrhea, nausea.',
    );
  });

  it('ignores table captions', () => {
    expect(
      extractCommonSideEffects(
        'Reactions are listed in Table 9. Table 9: Most Common Adverse Reactions (>5.0 Percent) in a Placebo-Controlled Study Adverse Reaction Diarrhea 53%',
      ),
    ).toBeUndefined();
  });
});

describe('summarizeLabel', () => {
  it('summarizes a prescription label', () => {
    const summary = summarizeLabel(lipitorLabel as OpenFdaLabel);
    expect(summary.kind).toBe('rx');
    expect(summary.title).toBe('Lipitor');
    expect(summary.genericName).toBe('Atorvastatin Calcium');
    expect(summary.commonSideEffects).toMatch(/^Most common adverse reactions .* nasopharyngitis/);
    expect(summary.sideEffectSections.map((s) => s.key)).toEqual([
      'adverse_reactions',
      'warnings_and_cautions',
      'contraindications',
    ]);
    expect(summary.interactionSections.map((s) => s.key)).toContain('drug_interactions');
    expect(summary.interactionSections[0].text).not.toMatch(/^7 DRUG INTERACTIONS/);
    expect(summary.dailyMedUrl).toBe(
      'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=a60cc18b-0631-4cf0-b021-9f52224ece65',
    );
  });

  it('summarizes an OTC label with its own sections', () => {
    const summary = summarizeLabel(advilLabel as OpenFdaLabel);
    expect(summary.kind).toBe('otc');
    expect(summary.sideEffectSections.map((s) => s.key)).toEqual(
      expect.arrayContaining(['warnings', 'do_not_use', 'stop_use']),
    );
    const askPharmacist = summary.interactionSections.find((s) => s.key === 'ask_doctor_or_pharmacist');
    expect(askPharmacist?.text).toMatch(/aspirin/i);
  });
});

describe('scoreLabel', () => {
  it('prefers the label for the exact product', () => {
    const exact = { openfda: { rxcui: ['123'] }, drug_interactions: ['x'] } as OpenFdaLabel;
    const other = { openfda: { rxcui: ['999'] }, drug_interactions: ['x'], adverse_reactions: ['y'] } as OpenFdaLabel;
    expect(scoreLabel(exact, { rxcui: '123' })).toBeGreaterThan(scoreLabel(other, { rxcui: '123' }));
  });
});
