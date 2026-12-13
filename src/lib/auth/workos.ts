/**
 * The parts of the WorkOS AuthKit API a public client uses: the hosted sign-in page, the PKCE code
 * exchange, refresh tokens and sign-out. A public client (a phone app or a web page) has no API
 * key, so it proves itself with PKCE instead (RFC 7636).
 *
 * Reference: https://workos.com/docs/reference/authkit/authentication
 */

export interface AuthUser {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  profilePictureUrl: string | null;
  emailVerified: boolean;
}

export interface Session {
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
}

export type ScreenHint = 'sign-in' | 'sign-up';

/** An authentication failure. `transient` means it may work if tried again (offline, 5xx, 429). */
export class AuthError extends Error {
  readonly code?: string;
  readonly status?: number;
  readonly transient: boolean;

  constructor(message: string, opts: { code?: string; status?: number; transient?: boolean } = {}) {
    super(message);
    this.name = 'AuthError';
    this.code = opts.code;
    this.status = opts.status;
    this.transient = opts.transient ?? false;
  }
}

const TRANSIENT_STATUS = new Set([408, 429, 500, 502, 503, 504]);

// ---------- Encoding (no Buffer or TextDecoder on React Native) ----------

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

export function base64UrlEncode(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63];
    if (i + 1 < bytes.length) out += B64[(n >> 6) & 63];
    if (i + 2 < bytes.length) out += B64[n & 63];
  }
  return out;
}

export function base64UrlDecode(text: string): Uint8Array {
  const clean = text.replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  const bytes: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const ch of clean) {
    const value = B64.indexOf(ch);
    if (value < 0) throw new Error('Invalid base64');
    buffer = (buffer << 6) | value;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((buffer >> bits) & 0xff);
    }
  }
  return Uint8Array.from(bytes);
}

function utf8Decode(bytes: Uint8Array): string {
  let escaped = '';
  for (const b of bytes) escaped += `%${b.toString(16).padStart(2, '0')}`;
  return decodeURIComponent(escaped);
}

export function asciiBytes(text: string): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(new ArrayBuffer(text.length));
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
  return bytes;
}

// ---------- PKCE ----------

/** A code verifier from 32 random bytes: 43 URL-safe characters, as RFC 7636 recommends. */
export function makeCodeVerifier(randomBytes: (count: number) => Uint8Array): string {
  return base64UrlEncode(randomBytes(32));
}

/** The S256 code challenge for a verifier. `sha256` is supplied by the platform. */
export async function makeCodeChallenge(
  verifier: string,
  sha256: (data: Uint8Array<ArrayBuffer>) => Promise<ArrayBuffer | Uint8Array>,
): Promise<string> {
  const digest = await sha256(asciiBytes(verifier));
  return base64UrlEncode(digest instanceof Uint8Array ? digest : new Uint8Array(digest));
}

// ---------- URLs ----------

function endpoint(apiUrl: URL, path: string): URL {
  return new URL(path, apiUrl);
}

export function authorizeUrl(opts: {
  apiUrl: URL;
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  state: string;
  screenHint?: ScreenHint;
  /** 0 makes AuthKit ask for credentials again even if the browser remembers the person. */
  maxAge?: number;
}): string {
  const url = endpoint(opts.apiUrl, '/user_management/authorize');
  const params: Record<string, string | undefined> = {
    response_type: 'code',
    client_id: opts.clientId,
    redirect_uri: opts.redirectUri,
    provider: 'authkit',
    code_challenge: opts.codeChallenge,
    code_challenge_method: 'S256',
    state: opts.state,
    screen_hint: opts.screenHint,
    max_age: opts.maxAge === undefined ? undefined : String(opts.maxAge),
  };
  for (const [key, value] of Object.entries(params)) if (value !== undefined) url.searchParams.set(key, value);
  return url.toString();
}

/**
 * AuthKit skips its form when the browser still has a session. `max_age=0` makes it ask for
 * credentials again. The web SDK builds the address itself and has no option for this.
 */
export function requireFreshSignIn(authorizationUrl: string): string {
  const url = new URL(authorizationUrl);
  url.searchParams.set('max_age', '0');
  return url.toString();
}

export function logoutUrl(apiUrl: URL, sessionId: string, returnTo?: string): string {
  const url = endpoint(apiUrl, '/user_management/sessions/logout');
  url.searchParams.set('session_id', sessionId);
  if (returnTo) url.searchParams.set('return_to', returnTo);
  return url.toString();
}

/** Reads the code from the URL AuthKit redirected back to, checking it answers our request. */
export function parseRedirect(redirectedTo: string, expectedState: string): { code: string } {
  let url: URL;
  try {
    url = new URL(redirectedTo);
  } catch {
    throw new AuthError('The sign-in page returned an unreadable address.');
  }
  const error = url.searchParams.get('error');
  if (error) {
    const description = url.searchParams.get('error_description');
    throw new AuthError(description || `Sign-in failed (${error}).`, { code: error });
  }
  if (url.searchParams.get('state') !== expectedState) {
    throw new AuthError('The sign-in response did not match this request. Please try again.', { code: 'state_mismatch' });
  }
  const code = url.searchParams.get('code');
  if (!code) throw new AuthError('The sign-in page returned no code. Please try again.', { code: 'missing_code' });
  return { code };
}

// ---------- Tokens ----------

interface RawUser {
  id: string;
  email: string;
  first_name?: string | null;
  last_name?: string | null;
  profile_picture_url?: string | null;
  email_verified?: boolean;
}

export function toUser(raw: RawUser): AuthUser {
  return {
    id: raw.id,
    email: raw.email,
    firstName: raw.first_name ?? null,
    lastName: raw.last_name ?? null,
    profilePictureUrl: raw.profile_picture_url ?? null,
    emailVerified: raw.email_verified ?? false,
  };
}

async function authenticate(apiUrl: URL, body: Record<string, string>, fetchImpl: typeof fetch): Promise<Session> {
  let response: Response;
  try {
    response = await fetchImpl(endpoint(apiUrl, '/user_management/authenticate').toString(), {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch (cause) {
    throw new AuthError('Could not reach the sign-in service. Check the connection and try again.', {
      transient: true,
      code: cause instanceof Error ? cause.name : undefined,
    });
  }
  const data = (await response.json().catch(() => ({}))) as {
    user?: RawUser;
    access_token?: string;
    refresh_token?: string;
    error?: string;
    error_description?: string;
    message?: string;
  };
  if (!response.ok || !data.user || !data.access_token || !data.refresh_token) {
    throw new AuthError(data.error_description || data.message || `Sign-in failed (HTTP ${response.status}).`, {
      code: data.error,
      status: response.status,
      transient: TRANSIENT_STATUS.has(response.status),
    });
  }
  return { user: toUser(data.user), accessToken: data.access_token, refreshToken: data.refresh_token };
}

export function exchangeCode(
  opts: { apiUrl: URL; clientId: string; code: string; codeVerifier: string },
  fetchImpl: typeof fetch = fetch,
): Promise<Session> {
  return authenticate(
    opts.apiUrl,
    { client_id: opts.clientId, grant_type: 'authorization_code', code: opts.code, code_verifier: opts.codeVerifier },
    fetchImpl,
  );
}

/** WorkOS refresh tokens are single-use: keep the new one this returns. */
export function refreshSession(
  opts: { apiUrl: URL; clientId: string; refreshToken: string },
  fetchImpl: typeof fetch = fetch,
): Promise<Session> {
  return authenticate(
    opts.apiUrl,
    { client_id: opts.clientId, grant_type: 'refresh_token', refresh_token: opts.refreshToken },
    fetchImpl,
  );
}

/** Reads an access token's claims. It does not verify the signature: only the server can rely on them. */
export function readClaims(accessToken: string): { sid?: string; exp?: number } {
  const part = accessToken.split('.')[1];
  if (!part) return {};
  try {
    return JSON.parse(utf8Decode(base64UrlDecode(part))) as { sid?: string; exp?: number };
  } catch {
    return {};
  }
}

/** True when the token expires within `marginSeconds`. */
export function isExpiring(accessToken: string, nowMs: number, marginSeconds = 60): boolean {
  const { exp } = readClaims(accessToken);
  return exp === undefined || exp * 1000 - marginSeconds * 1000 <= nowMs;
}

export function displayName(user: Pick<AuthUser, 'firstName' | 'lastName' | 'email'>): string {
  const name = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
  return name || user.email;
}
