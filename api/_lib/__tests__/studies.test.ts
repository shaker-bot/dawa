/**
 * @jest-environment node
 */
import { generateKeyPairSync, sign } from 'node:crypto';

import { verifyAccessToken } from '../token';
import {
  createStudyAsker,
  fetchStudySummary,
  grokRequest,
  handleStudies,
  normalizeStudyUrl,
  parseStudyQuery,
  readStudySummary,
  type StudyDeps,
  type StudyQuery,
  StudyFailure,
} from '../studies';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'key_1', alg: 'RS256', use: 'sig' };
const b64 = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
const now = Math.floor(Date.now() / 1000);
function mint(sub: string) {
  const head = `${b64({ alg: 'RS256', typ: 'JWT', kid: 'key_1' })}.${b64({ sub, exp: now + 300 })}`;
  return `${head}.${sign('RSA-SHA256', Buffer.from(head), privateKey).toString('base64url')}`;
}
const keys = async () => [jwk];

const query: StudyQuery = {
  drug: 'atorvastatin',
  ingredients: ['atorvastatin'],
  classes: ['HMG-CoA Reductase Inhibitor'],
  question: 'What do published studies say about muscle symptoms?',
};

function payload(text: string, citations: string[]) {
  return {
    status: 'completed',
    citations,
    output: [{ type: 'message', content: [{ type: 'output_text', text }] }],
  };
}

const cited = 'https://pubmed.ncbi.nlm.nih.gov/12345/';

describe('parseStudyQuery', () => {
  it('keeps the medicine and the question, and drops anything else', () => {
    const parsed = parseStudyQuery({ ...query, person: 'Sam', dose: '40 mg' });
    expect(parsed).toEqual({ ok: true, query });
  });

  it('rejects a question that is only a word', () => {
    expect(parseStudyQuery({ drug: 'ibuprofen', question: 'effects' }).ok).toBe(false);
  });
});

describe('readStudySummary', () => {
  const summary = {
    overview: 'A large review reported muscle symptoms in a small share of people.',
    limits: 'The review did not cover every dose.',
    studies: [
      {
        title: 'Statin muscle symptoms',
        year: '2022',
        source: 'The Lancet',
        url: cited,
        finding: 'Muscle symptoms were uncommon in the trials it pooled.',
      },
      {
        title: 'A blog',
        year: '2024',
        source: 'Example',
        url: 'https://example.com/statins',
        finding: 'This page is not a study site.',
      },
    ],
  };

  it('keeps a cited study on an allowed site and drops the rest', () => {
    const read = readStudySummary(payload(JSON.stringify(summary), [cited]));
    expect(read.studies).toEqual([
      {
        title: 'Statin muscle symptoms',
        year: '2022',
        source: 'The Lancet',
        url: 'https://pubmed.ncbi.nlm.nih.gov/12345',
        finding: 'Muscle symptoms were uncommon in the trials it pooled.',
      },
    ]);
    expect(read.overview).toBe(summary.overview);
  });

  it('refuses an uncited study instead of repeating its claims', () => {
    const read = readStudySummary(payload(JSON.stringify(summary), []));
    expect(read.studies).toEqual([]);
    expect(read.overview).toMatch(/could be confirmed/);
  });

  it('rejects links that are not https pages on a study site', () => {
    expect(normalizeStudyUrl('http://pubmed.ncbi.nlm.nih.gov/1')).toBeNull();
    expect(normalizeStudyUrl('https://user:pass@pubmed.ncbi.nlm.nih.gov/1')).toBeNull();
    expect(normalizeStudyUrl('javascript:alert(1)')).toBeNull();
  });
});

describe('grokRequest', () => {
  it('searches only study sites, does not store the conversation, and keeps the key out of the body', () => {
    const body = grokRequest(query, 'grok-4.7');
    expect(body.store).toBe(false);
    expect(body.reasoning).toEqual({ effort: 'low' });
    expect(body).not.toHaveProperty('apiKey');
    expect(JSON.stringify(body)).not.toContain('xai-');
    const tool = (body.tools as { filters: { allowed_domains: string[] } }[])[0];
    expect(tool.filters.allowed_domains).toEqual([
      'pubmed.ncbi.nlm.nih.gov',
      'pmc.ncbi.nlm.nih.gov',
      'clinicaltrials.gov',
      'www.cochranelibrary.com',
      'www.fda.gov',
    ]);
    expect(JSON.stringify(body.input)).toContain(query.question);
  });
});

describe('fetchStudySummary', () => {
  it('sends the key as a header and reads the summary', async () => {
    const fetchImpl = jest.fn(async (_url: string, init: RequestInit) => {
      expect(init.headers).toMatchObject({ authorization: 'Bearer test-key' });
      const sent = JSON.parse(String(init.body));
      expect(sent.model).toBe('grok-4.7');
      return Response.json(
        payload(
          JSON.stringify({
            overview: 'One trial found no meaningful difference.',
            limits: 'It was short.',
            studies: [],
          }),
          [],
        ),
      );
    });
    const summary = await fetchStudySummary(query, {
      apiKey: 'test-key',
      model: 'grok-4.7',
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(summary.overview).toMatch(/no meaningful difference/);
    expect(fetchImpl).toHaveBeenCalledWith('https://api.x.ai/v1/responses', expect.any(Object));
  });

  it('hides an upstream failure', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const fetchImpl = async () => new Response('no', { status: 402 });
    await expect(fetchStudySummary(query, { apiKey: 'k', model: 'grok-4.7', fetchImpl })).rejects.toMatchObject({
      status: 502,
      message: 'Study summaries are unavailable right now.',
    });
  });
});

describe('handleStudies', () => {
  const summary = { overview: 'Nothing relevant was found.', studies: [], limits: 'The search was narrow.' };

  function deps(extra: Partial<StudyDeps> = {}): StudyDeps {
    return { ask: async () => summary, ...extra };
  }

  const req = (body?: unknown, token?: string) =>
    new Request('https://dawa.test/api/studies', {
      method: 'POST',
      headers: token ? { authorization: `Bearer ${token}` } : {},
      body: body === undefined ? 'not json' : JSON.stringify(body),
    });

  it('answers a question when accounts are off', async () => {
    const res = await handleStudies(req(query), deps());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(summary);
  });

  it('requires a token when accounts are on, and keeps accounts apart for the limit', async () => {
    const verify = (token: string) => verifyAccessToken(token, keys);
    expect((await handleStudies(req(query), deps({ verify }))).status).toBe(401);

    let bucket = '';
    const ask = async (_query: StudyQuery, who: string) => {
      bucket = who;
      return summary;
    };
    const res = await handleStudies(req(query, mint('user_sam')), deps({ verify, ask }));
    expect(res.status).toBe(200);
    expect(bucket).toBe('user_sam');
  });

  it('stops after the hourly limit and reuses a saved answer', async () => {
    let calls = 0;
    const ask = createStudyAsker({
      upstream: async () => {
        calls += 1;
        return summary;
      },
      limit: 1,
      now: () => 1_000,
    });
    const first = await handleStudies(req(query), { ask });
    const second = await handleStudies(req(query), { ask });
    const other = await handleStudies(req({ ...query, question: 'What do large reviews conclude?' }), { ask });
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(other.status).toBe(429);
    expect(calls).toBe(1);
  });

  it('returns the asker failure instead of a generic crash', async () => {
    const ask = async () => {
      throw new StudyFailure('Study summaries are not turned on for this server.', 503);
    };
    expect((await handleStudies(req(query), { ask })).status).toBe(503);
  });
});
