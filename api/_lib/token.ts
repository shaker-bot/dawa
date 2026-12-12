/**
 * Checks a WorkOS AuthKit access token: an RS256 JWT signed with a key from the WorkOS
 * environment's JWKS. Only Node's crypto module is used, so the functions need no extra packages.
 */
import { createPublicKey, type JsonWebKeyInput, verify } from 'node:crypto';

export class Unauthorized extends Error {}

export interface TokenClaims {
  /** The WorkOS user ID, user_... */
  userId: string;
  sessionId?: string;
}

type Jwk = JsonWebKeyInput['key'] & { kid?: string };
export type FetchKeys = () => Promise<Jwk[]>;

function decodePart(part: string): Record<string, unknown> {
  try {
    return JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
  } catch {
    throw new Unauthorized('Malformed token.');
  }
}

/** Fetches the JWKS, keeping it for 10 minutes, and again early when a token has an unknown key ID. */
export function jwksFetcher(url: string, fetchImpl: typeof fetch = fetch): (refresh?: boolean) => Promise<Jwk[]> {
  let cached: { keys: Jwk[]; at: number } | undefined;
  return async (refresh = false) => {
    if (cached && !refresh && Date.now() - cached.at < 10 * 60_000) return cached.keys;
    const response = await fetchImpl(url);
    if (!response.ok) throw new Error(`JWKS request failed: ${response.status}`);
    const { keys } = (await response.json()) as { keys: Jwk[] };
    cached = { keys, at: Date.now() };
    return keys;
  };
}

export async function verifyAccessToken(
  token: string,
  getKeys: (refresh?: boolean) => Promise<Jwk[]>,
  nowSeconds = Math.floor(Date.now() / 1000),
): Promise<TokenClaims> {
  const parts = token.split('.');
  if (parts.length !== 3) throw new Unauthorized('Malformed token.');
  const [headerPart, payloadPart, signaturePart] = parts;
  const header = decodePart(headerPart);
  if (header.alg !== 'RS256') throw new Unauthorized('Unexpected token algorithm.');

  let keys = await getKeys();
  let jwk = keys.find((k) => k.kid === header.kid);
  if (!jwk) {
    keys = await getKeys(true);
    jwk = keys.find((k) => k.kid === header.kid);
  }
  if (!jwk) throw new Unauthorized('Unknown signing key.');

  const valid = verify(
    'RSA-SHA256',
    Buffer.from(`${headerPart}.${payloadPart}`),
    createPublicKey({ key: jwk, format: 'jwk' }),
    Buffer.from(signaturePart, 'base64url'),
  );
  if (!valid) throw new Unauthorized('Bad token signature.');

  const claims = decodePart(payloadPart);
  // A little leeway for clock differences.
  if (typeof claims.exp !== 'number' || claims.exp + 30 < nowSeconds) throw new Unauthorized('Token expired.');
  if (typeof claims.sub !== 'string' || !claims.sub) throw new Unauthorized('Token has no user.');
  return { userId: claims.sub, sessionId: typeof claims.sid === 'string' ? claims.sid : undefined };
}

export function bearerToken(request: Request): string {
  const header = request.headers.get('authorization') ?? '';
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match) throw new Unauthorized('Sign in first.');
  return match[1].trim();
}
