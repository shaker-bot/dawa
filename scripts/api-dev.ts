/**
 * Runs Dawa's API (the functions in /api) on http://localhost:3001 for local development, with the
 * same handlers Vercel runs. Reads .env.local. Needs DATABASE_URL (any Postgres) and
 * EXPO_PUBLIC_WORKOS_CLIENT_ID; WORKOS_API_KEY only for deleting accounts. XAI_API_KEY turns on
 * study summaries. Point the app at it with EXPO_PUBLIC_API_URL=http://localhost:3001.
 */
import { createServer } from 'node:http';

import { defaultDeps } from '../api/_lib/deps';
import { handleAccount, handleCare } from '../api/_lib/handlers';
import studiesEndpoint from '../api/studies';

const PORT = Number(process.env.API_PORT ?? 3001);
const routes: Record<string, typeof handleCare> = { '/api/care': handleCare, '/api/account': handleAccount };

createServer(async (req, res) => {
  const origin = req.headers.origin ?? '';
  // Only the dev server allows other origins; on Vercel the website and the API share one.
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
    res.setHeader('access-control-allow-origin', origin);
    res.setHeader('access-control-allow-headers', 'authorization, content-type');
    res.setHeader('access-control-allow-methods', 'GET, PUT, POST, DELETE');
  }
  if (req.method === 'OPTIONS') return void res.writeHead(204).end();

  const url = new URL(req.url ?? '/', `http://localhost:${PORT}`);
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const request = new Request(url, {
    method: req.method,
    headers: req.headers as Record<string, string>,
    body: chunks.length && req.method !== 'GET' && req.method !== 'HEAD' ? Buffer.concat(chunks) : undefined,
  });
  const response =
    url.pathname === '/api/studies'
      ? await studiesEndpoint.fetch(request)
      : routes[url.pathname]
        ? await routes[url.pathname](request, defaultDeps)
        : null;
  if (!response) return void res.writeHead(404).end();
  console.log(`${req.method} ${url.pathname} ${response.status}`);
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
}).listen(PORT, () => console.log(`Dawa API on http://localhost:${PORT}`));
