import { explainFinding, leadSentences, mechanismNote, sourcesFor, summarizeDetails } from '../explain';
import type { Finding } from '../interactions';
import type { DrugProfile } from '../types';

describe('leadSentences', () => {
  it('keeps the first two sentences and ignores abbreviations and decimals', () => {
    const text = 'Lipitor is a statin, e.g. for adults. It lowers LDL by 2.5 mg/dL steps. It is taken daily.';
    expect(leadSentences(text)).toBe('Lipitor is a statin, e.g. for adults. It lowers LDL by 2.5 mg/dL steps.');
  });
});

describe('summarizeDetails', () => {
  it('reads plain sections in order and keeps one patient-written section', () => {
    const details = summarizeDetails(
      {
        set_id: 'abc',
        mechanism_of_action: ['12.1 Mechanism of Action Warfarin acts by inhibiting vitamin K.'],
        indications_and_usage: ['1 INDICATIONS AND USAGE Warfarin is indicated for prophylaxis of clots.'],
        spl_medguide: [
          'Read this Medication Guide before you start. What is the most important information? Bleeding.',
        ],
        information_for_patients: ['Advise patients to tell their doctor about bleeding.'],
      },
      'rx',
    );
    expect(details.sections.map((s) => s.title)).toEqual([
      'What it is for',
      'How it works',
      'Medication Guide (written for patients)',
    ]);
    expect(details.sections[0].text).toBe('Warfarin is indicated for prophylaxis of clots.');
    expect(details.sections[2].text.startsWith('What is the most important information')).toBe(true);
  });

  it('uses Drug Facts sections for OTC labels', () => {
    const details = summarizeDetails({ purpose: ['Purpose Pain reliever/fever reducer'], uses: ['x'] }, 'otc');
    expect(details.sections[0]).toMatchObject({ title: 'What it is for', text: 'Pain reliever/fever reducer' });
  });
});

describe('mechanismNote', () => {
  it('explains enzyme inhibitors and inducers', () => {
    expect(mechanismNote('CYP3A4 inhibitor')).toMatch(/slows it down/);
    expect(mechanismNote('CYP2C9 inducer')).toMatch(/speeds it up/);
    expect(mechanismNote('something else')).toBeUndefined();
  });
});

const profile = (classes: string[]): DrugProfile => ({
  key: 'k',
  name: 'x',
  ingredients: [{ name: 'ibuprofen' }],
  brandNames: [],
  classes,
  mechanisms: [],
  label: null,
  fetchedAt: '2026-01-01T00:00:00Z',
});

describe('explainFinding', () => {
  const names = { a: 'Advil', b: 'Aleve' };

  it('explains a same-class finding with background on the class', () => {
    const finding: Finding = {
      id: 'f',
      kind: 'same-class',
      strength: 'caution',
      medIds: ['a', 'b'],
      title: 'Advil + Aleve',
      summary: 'Both are NSAIDs.',
      evidence: [],
    };
    const nsaid = ['Nonsteroidal Anti-inflammatory Drug'];
    const x = explainFinding(finding, names, { a: profile(nsaid), b: profile(nsaid) });
    expect(x.why[0]).toMatch(/Advil and Aleve are the same type/);
    expect(x.background).toEqual([{ term: 'NSAID', note: expect.stringMatching(/bleeding/) }]);
    expect(x.questions.length).toBeGreaterThan(0);
  });

  it('says how a label matched by class', () => {
    const finding: Finding = {
      id: 'g',
      kind: 'label',
      strength: 'avoid',
      medIds: ['a', 'b'],
      title: 'Warfarin + Advil',
      summary: 'The warfarin label mentions NSAIDs.',
      evidence: [
        {
          labelMedId: 'b',
          labelTitle: 'Warfarin',
          labelUrl: 'https://dailymed.example/w',
          mentionedMedId: 'a',
          matches: [{ term: 'nsaids', kind: 'class', via: 'NSAID' }],
          excerpts: [],
          strength: 'avoid',
        },
      ],
    };
    const x = explainFinding(finding, names, {});
    expect(x.why[0]).toBe(
      'The Warfarin label talks about a whole type of medicine ("nsaids"), and Advil belongs to it (NSAID).',
    );
    expect(x.level).toMatch(/do not stop a prescribed medicine/);
  });
});

describe('sourcesFor', () => {
  it('always links MedlinePlus, and RxNav when there is an RxCUI', () => {
    const sources = sourcesFor({ ...profile([]), rxcui: '5640' });
    expect(sources.map((s) => s.publisher)).toEqual([
      'NLM RxNorm and RxClass',
      'U.S. National Library of Medicine (written for patients)',
    ]);
  });
});
