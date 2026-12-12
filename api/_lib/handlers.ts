/**
 * The Dawa API, as plain Request -> Response functions so tests and the local dev server can call
 * them without Vercel. Files under api/_lib are not deployed as endpoints themselves.
 *
 * GET    /api/care     The signed-in account's saved data: { data, savedAt } or { data: null }.
 * PUT    /api/care     Saves it: { data, savedAt }. A copy older than the stored one is refused (409).
 * DELETE /api/account  Deletes the account's data and the WorkOS user.
 */
import { bearerToken, type TokenClaims, Unauthorized } from './token';

export interface SavedCare {
  data: unknown;
  savedAt: string;
}

export interface CareStore {
  get(userId: string): Promise<SavedCare | null>;
  /** Saves unless a newer copy is stored. Returns false when it was refused. */
  put(userId: string, care: SavedCare): Promise<boolean>;
  remove(userId: string): Promise<void>;
}

/** A missing server setting, such as an environment variable. Its message names no secret. */
export class ConfigError extends Error {}

export interface Deps {
  verify(token: string): Promise<TokenClaims>;
  store: CareStore;
  /** Deletes the user at WorkOS. */
  deleteUser(userId: string): Promise<void>;
}

/** Big enough for years of dose history; Vercel itself stops at 4.5 MB. */
const MAX_BODY_BYTES = 2_000_000;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });
}

async function authenticate(request: Request, deps: Deps): Promise<TokenClaims | Response> {
  try {
    return await deps.verify(bearerToken(request));
  } catch (error) {
    if (error instanceof Unauthorized) return json({ error: error.message }, 401);
    throw error;
  }
}

/** Deps, or a function that builds them, so a setup error becomes a JSON error, not a crash. */
type DepsSource = Deps | (() => Deps);

async function guard(source: DepsSource, run: (deps: Deps) => Promise<Response>): Promise<Response> {
  try {
    return await run(typeof source === 'function' ? source() : source);
  } catch (error) {
    console.error(error);
    if (error instanceof ConfigError) return json({ error: `Server setup: ${error.message}` }, 500);
    return json({ error: 'Something went wrong on the server.' }, 500);
  }
}

export function handleCare(request: Request, source: DepsSource): Promise<Response> {
  return guard(source, async (deps) => {
    if (request.method !== 'GET' && request.method !== 'PUT') return json({ error: 'Method not allowed.' }, 405);
    const claims = await authenticate(request, deps);
    if (claims instanceof Response) return claims;

    if (request.method === 'GET') {
      const saved = await deps.store.get(claims.userId);
      return json(saved ?? { data: null, savedAt: null });
    }

    const text = await request.text();
    if (Buffer.byteLength(text) > MAX_BODY_BYTES) return json({ error: 'Too much data.' }, 413);
    let body: Partial<SavedCare>;
    try {
      body = JSON.parse(text);
    } catch {
      return json({ error: 'Body must be JSON.' }, 400);
    }
    const savedAt = typeof body.savedAt === 'string' ? new Date(body.savedAt) : null;
    if (!savedAt || Number.isNaN(savedAt.getTime()) || typeof body.data !== 'object' || body.data === null) {
      return json({ error: 'Expected { data, savedAt }.' }, 400);
    }
    const stored = await deps.store.put(claims.userId, { data: body.data, savedAt: savedAt.toISOString() });
    if (!stored) return json({ error: 'A newer copy is saved.' }, 409);
    return json({ savedAt: savedAt.toISOString() });
  });
}

export function handleAccount(request: Request, source: DepsSource): Promise<Response> {
  return guard(source, async (deps) => {
    if (request.method !== 'DELETE') return json({ error: 'Method not allowed.' }, 405);
    const claims = await authenticate(request, deps);
    if (claims instanceof Response) return claims;
    // The WorkOS user goes first: if that fails, the data is still there to try again.
    await deps.deleteUser(claims.userId);
    await deps.store.remove(claims.userId);
    return json({ deleted: true });
  });
}
