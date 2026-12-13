import { createHash } from 'node:crypto';

import { readAuthConfig } from '../config';
import {
  AuthError,
  authorizeUrl,
  base64UrlDecode,
  base64UrlEncode,
  displayName,
  exchangeCode,
  isExpiring,
  logoutUrl,
  makeCodeChallenge,
  requireFreshSignIn,
  parseRedirect,
  readClaims,
  refreshSession,
} from '../workos';

const sha256 = async (data: Uint8Array) => new Uint8Array(createHash('sha256').update(data).digest());
const api = new URL('https://api.workos.com');

function fakeJwt(claims: object): string {
  const part = (o: object) => base64UrlEncode(new TextEncoder().encode(JSON.stringify(o)));
  return `${part({ alg: 'RS256' })}.${part(claims)}.signature`;
}

function respond(status: number, body: object): typeof fetch {
  return jest.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;
}

describe('PKCE', () => {
  it('derives the S256 challenge from the RFC 7636 example verifier', async () => {
    // RFC 7636, appendix B.
    const challenge = await makeCodeChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk', sha256);
    expect(challenge).toBe('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
  });

  it('encodes and decodes base64url without padding', () => {
    for (const length of [0, 1, 2, 3, 31, 32, 33]) {
      const bytes = Uint8Array.from({ length }, (_, i) => (i * 37 + 11) % 256);
      const text = base64UrlEncode(bytes);
      expect(text).toMatch(/^[A-Za-z0-9_-]*$/);
      expect(text).toBe(Buffer.from(bytes).toString('base64url'));
      expect(Array.from(base64UrlDecode(text))).toEqual(Array.from(bytes));
    }
  });
});

describe('URLs', () => {
  it('asks AuthKit for a PKCE code, on the sign-up screen when asked', () => {
    const url = new URL(
      authorizeUrl({
        apiUrl: api,
        clientId: 'client_123',
        redirectUri: 'dawa://callback',
        codeChallenge: 'challenge',
        state: 'state-1',
        screenHint: 'sign-up',
        maxAge: 0,
      }),
    );
    expect(url.origin + url.pathname).toBe('https://api.workos.com/user_management/authorize');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      response_type: 'code',
      client_id: 'client_123',
      redirect_uri: 'dawa://callback',
      provider: 'authkit',
      code_challenge: 'challenge',
      code_challenge_method: 'S256',
      state: 'state-1',
      screen_hint: 'sign-up',
      max_age: '0',
    });
  });

  it('adds max_age=0 to an address the web SDK already built', () => {
    const fresh = new URL(requireFreshSignIn('https://api.workos.com/user_management/authorize?client_id=client_1&state=s1'));
    expect(fresh.searchParams.get('max_age')).toBe('0');
    expect(fresh.searchParams.get('client_id')).toBe('client_1');
    expect(fresh.searchParams.get('state')).toBe('s1');
  });

  it('builds the sign-out URL for a session', () => {
    expect(logoutUrl(api, 'session_1', 'https://app.example.com')).toBe(
      'https://api.workos.com/user_management/sessions/logout?session_id=session_1&return_to=https%3A%2F%2Fapp.example.com',
    );
  });
});

describe('parseRedirect', () => {
  it('returns the code when the state matches', () => {
    expect(parseRedirect('dawa://callback?code=abc&state=s1', 's1')).toEqual({ code: 'abc' });
  });

  it('refuses a response to a different request', () => {
    expect(() => parseRedirect('dawa://callback?code=abc&state=other', 's1')).toThrow(AuthError);
  });

  it("passes on AuthKit's error description", () => {
    expect(() => parseRedirect('dawa://callback?error=access_denied&error_description=Denied&state=s1', 's1')).toThrow(
      'Denied',
    );
  });
});

describe('token requests', () => {
  const user = { id: 'user_1', email: 'sam@example.com', first_name: 'Sam', last_name: null, email_verified: true };

  it('exchanges a code with the verifier and no secret', async () => {
    const fetchImpl = respond(200, { user, access_token: 'at', refresh_token: 'rt' });
    const session = await exchangeCode({ apiUrl: api, clientId: 'client_1', code: 'c', codeVerifier: 'v' }, fetchImpl);
    expect(session).toEqual({
      user: { id: 'user_1', email: 'sam@example.com', firstName: 'Sam', lastName: null, profilePictureUrl: null, emailVerified: true },
      accessToken: 'at',
      refreshToken: 'rt',
    });
    const [url, init] = (fetchImpl as jest.Mock).mock.calls[0];
    expect(url).toBe('https://api.workos.com/user_management/authenticate');
    expect(JSON.parse(init.body)).toEqual({ client_id: 'client_1', grant_type: 'authorization_code', code: 'c', code_verifier: 'v' });
  });

  it('treats a rejected refresh token as final and a server error as transient', async () => {
    const rejected = await refreshSession(
      { apiUrl: api, clientId: 'c', refreshToken: 'old' },
      respond(400, { error: 'invalid_grant', error_description: 'Refresh token already used.' }),
    ).catch((e: AuthError) => e);
    expect(rejected).toMatchObject({ code: 'invalid_grant', status: 400, transient: false, message: 'Refresh token already used.' });

    const unavailable = await refreshSession({ apiUrl: api, clientId: 'c', refreshToken: 'rt' }, respond(503, {})).catch(
      (e: AuthError) => e,
    );
    expect(unavailable).toMatchObject({ status: 503, transient: true });
  });

  it('treats a network failure as transient', async () => {
    const offline = jest.fn(async () => {
      throw new TypeError('Network request failed');
    }) as unknown as typeof fetch;
    await expect(refreshSession({ apiUrl: api, clientId: 'c', refreshToken: 'rt' }, offline)).rejects.toMatchObject({
      transient: true,
    });
  });
});

describe('access token claims', () => {
  it('reads the session ID and expiry', () => {
    const token = fakeJwt({ sid: 'session_1', exp: 2_000_000_000, org: 'Café' });
    expect(readClaims(token)).toMatchObject({ sid: 'session_1', exp: 2_000_000_000, org: 'Café' });
    expect(isExpiring(token, 2_000_000_000_000 - 120_000)).toBe(false);
    expect(isExpiring(token, 2_000_000_000_000 - 30_000)).toBe(true);
    expect(readClaims('not-a-token')).toEqual({});
  });
});

describe('readAuthConfig', () => {
  it('is off without a client ID', () => {
    expect(readAuthConfig({})).toBeNull();
    expect(readAuthConfig({ clientId: '  ' })).toBeNull();
  });

  it('defaults to the WorkOS API and refuses an API key', () => {
    expect(readAuthConfig({ clientId: 'client_1' })).toEqual({
      clientId: 'client_1',
      apiUrl: new URL('https://api.workos.com'),
      devMode: undefined,
    });
    expect(readAuthConfig({ clientId: 'client_1', apiUrl: 'http://localhost:4100', devMode: 'true' })?.devMode).toBe(true);
    expect(() => readAuthConfig({ clientId: 'sk_test_123' })).toThrow('API key');
  });
});

it('names people by name, or by email when WorkOS has no name', () => {
  expect(displayName({ firstName: 'Sam', lastName: 'Lee', email: 's@example.com' })).toBe('Sam Lee');
  expect(displayName({ firstName: null, lastName: null, email: 's@example.com' })).toBe('s@example.com');
});
