import { askAboutStudies, type StudyQuery } from '../studies';

const query: StudyQuery = {
  drug: 'ibuprofen',
  ingredients: ['ibuprofen'],
  classes: ['NSAID'],
  question: 'What do published studies say about this medicine?',
};

describe('askAboutStudies', () => {
  it('posts only the medicine and the question, with the account token', async () => {
    const fetchImpl = jest.fn(async (_url: string, init: RequestInit) => {
      expect(init.method).toBe('POST');
      expect(init.headers).toMatchObject({ authorization: 'Bearer token' });
      expect(JSON.parse(String(init.body))).toEqual(query);
      return Response.json({
        overview: 'Reviews describe stomach and kidney effects.',
        limits: 'They do not set a dose for this person.',
        studies: [
          {
            title: 'An NSAID review',
            year: '2019',
            source: 'Cochrane',
            url: 'https://www.cochranelibrary.com/cdsr/doi/10.1002/example',
            finding: 'The review reported a higher chance of stomach bleeding.',
          },
          { title: 'Dropped', finding: 'no link', url: 'notaurl' },
        ],
      });
    });
    const summary = await askAboutStudies(query, async () => 'token', {
      base: 'https://dawa.test',
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(fetchImpl).toHaveBeenCalledWith('https://dawa.test/api/studies', expect.any(Object));
    expect(summary.studies).toHaveLength(1);
    expect(summary.studies[0].title).toBe('An NSAID review');
  });

  it('surfaces the server message', async () => {
    const fetchImpl = async () => Response.json({ error: 'Sign in first.' }, { status: 401 });
    await expect(askAboutStudies(query, null, { base: 'https://dawa.test', fetchImpl })).rejects.toMatchObject({
      message: 'Sign in first.',
      status: 401,
    });
  });

  it('refuses when this build has no server', async () => {
    await expect(askAboutStudies(query, null, { base: null })).rejects.toMatchObject({ status: 0 });
  });
});
