/**
 * Asks Dawa's server to summarize published studies. The server calls Grok; this app never holds
 * an API key. Only the medicine's public name, ingredients, classes and the question are sent.
 */
import { apiBase as defaultApiBase } from './sync';

export interface StudyQuery {
  drug: string;
  ingredients: string[];
  classes: string[];
  question: string;
}

export interface CitedStudy {
  title: string;
  year: string;
  source: string;
  url: string;
  finding: string;
}

export interface StudySummary {
  overview: string;
  studies: CitedStudy[];
  limits: string;
}

export class StudiesError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

const TIMEOUT_MS = 55_000;

function readSummary(body: unknown): StudySummary {
  if (!body || typeof body !== 'object') throw new StudiesError('The study search failed. Try again.', 502);
  const overview = (body as { overview?: unknown }).overview;
  const limits = (body as { limits?: unknown }).limits;
  const studies = (body as { studies?: unknown }).studies;
  if (typeof overview !== 'string' || typeof limits !== 'string' || !Array.isArray(studies)) {
    throw new StudiesError('The study search failed. Try again.', 502);
  }
  const cited: CitedStudy[] = [];
  for (const item of studies) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    if (typeof row.title !== 'string' || typeof row.finding !== 'string' || typeof row.url !== 'string') continue;
    if (!row.url.startsWith('https://')) continue;
    cited.push({
      title: row.title,
      finding: row.finding,
      url: row.url,
      year: typeof row.year === 'string' ? row.year : '',
      source: typeof row.source === 'string' ? row.source : '',
    });
  }
  return { overview, limits, studies: cited };
}

export async function askAboutStudies(
  query: StudyQuery,
  getAccessToken: (() => Promise<string>) | null,
  options?: { base?: string | null; fetchImpl?: typeof fetch },
): Promise<StudySummary> {
  const base = options && 'base' in options ? options.base : defaultApiBase;
  if (base === null) {
    throw new StudiesError('Study questions need Dawa\'s server, which this build is not pointed at.', 0);
  }
  const fetchImpl = options?.fetchImpl ?? fetch;
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (getAccessToken) headers.authorization = `Bearer ${await getAccessToken()}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetchImpl(`${base}/api/studies`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        drug: query.drug,
        ingredients: query.ingredients,
        classes: query.classes,
        question: query.question,
      }),
      signal: controller.signal,
    });
  } catch {
    throw new StudiesError('The study search did not connect. Try again.', 0);
  } finally {
    clearTimeout(timer);
  }
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  if (!response.ok) {
    const message =
      body && typeof body === 'object' && typeof (body as { error?: unknown }).error === 'string'
        ? (body as { error: string }).error
        : 'The study search failed. Try again.';
    throw new StudiesError(message, response.status);
  }
  return readSummary(body);
}
