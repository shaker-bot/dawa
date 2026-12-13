/**
 * POST /api/studies. Asks Grok, with web search, to summarize published studies for one medicine
 * or one combination. Needs XAI_API_KEY on the server. A search can take most of a minute, so the
 * function is allowed longer than the default. Vercel plans that cap functions at 10 seconds will
 * cut the search off; the app then says it took too long.
 */
import { accessTokenVerifier } from './_lib/deps';
import { createStudyAsker, fetchStudySummary, handleStudies, StudyFailure, type StudyDeps } from './_lib/studies';

export const maxDuration = 60;

let ready: StudyDeps | undefined;

function studyDeps(): StudyDeps {
  if (ready) return ready;
  const ask = createStudyAsker({
    upstream(query) {
      const apiKey = process.env.XAI_API_KEY?.trim();
      if (!apiKey) throw new StudyFailure('Study summaries are not turned on for this server.', 503);
      return fetchStudySummary(query, { apiKey, model: process.env.XAI_MODEL?.trim() || 'grok-4.7' });
    },
  });
  ready = { verify: accessTokenVerifier(), ask };
  return ready;
}

export default {
  fetch(request: Request) {
    return handleStudies(request, studyDeps);
  },
};
