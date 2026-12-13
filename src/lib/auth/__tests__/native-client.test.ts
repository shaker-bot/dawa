/**
 * The phone sign-in client against WorkOS's local API emulator (@workos/emulate), which accepts and
 * refuses what the real API does. The system browser sheet is replaced by a request that follows
 * AuthKit's redirect, as if the person had signed in as the given email.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { type ChildProcess, spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { get, request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import * as WebBrowser from 'expo-web-browser';

import { createAuthClient } from '../client';
import type { AuthConfig } from '../config';
import { AuthError, readClaims } from '../workos';

const mockSecure = new Map<string, string>();

jest.mock('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK: 0,
  getItemAsync: async (key: string) => mockSecure.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => void mockSecure.set(key, value),
  deleteItemAsync: async (key: string) => void mockSecure.delete(key),
}));

jest.mock('expo-crypto', () => {
  const crypto = jest.requireActual<typeof import('node:crypto')>('node:crypto');
  return {
    CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
    getRandomBytes: (count: number) => new Uint8Array(crypto.randomBytes(count)),
    digest: async (_algorithm: string, data: Uint8Array) =>
      new Uint8Array(crypto.createHash('sha256').update(data).digest()).buffer,
  };
});

jest.mock('expo-web-browser', () => ({ openAuthSessionAsync: jest.fn(), WebBrowserResultType: { CANCEL: 'cancel' } }));

const openAuthSession = WebBrowser.openAuthSessionAsync as jest.MockedFunction<typeof WebBrowser.openAuthSessionAsync>;

let emulator: ChildProcess;
let config: AuthConfig;

beforeAll(async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dawa-auth-'));
  const seed = join(dir, 'seed.json');
  writeFileSync(
    seed,
    JSON.stringify({
      users: [
        { email: 'sam@example.com', first_name: 'Sam', last_name: 'Lee', email_verified: true },
        { email: 'alex@example.com', first_name: 'Alex', email_verified: true },
      ],
    }),
  );
  // The package exports ESM only, so run its CLI rather than importing it into Jest.
  const cli = join(process.cwd(), 'node_modules/@workos/emulate/dist/cli.js');
  // dawa://callback parses with "callback" as its host, which the emulator must be told to allow.
  emulator = spawn(process.execPath, [cli, '--port', '0', '--json', '--redirect-hosts', 'callback', '--seed', seed], {
    stdio: ['ignore', 'pipe', 'inherit'],
    env: { ...process.env, NO_UPDATE_NOTIFIER: '1' },
  });
  const firstLine = await new Promise<string>((resolve, reject) => {
    createInterface({ input: emulator.stdout! }).once('line', resolve);
    emulator.once('exit', (code) => reject(new Error(`emulator exited with ${code}`)));
  });
  config = { clientId: 'client_test', apiUrl: new URL(JSON.parse(firstLine).url) };
  globalThis.fetch = nodeFetch;
}, 30_000);

afterAll(() => {
  emulator?.kill();
});

beforeEach(async () => {
  mockSecure.clear();
  await AsyncStorage.clear();
  await AsyncStorage.setItem('dawa-auth-installed', '1');
  openAuthSession.mockReset();
});

/**
 * Jest's Expo environment replaces fetch with a stub of Expo's native fetch, so the client's
 * requests go through this small node:http version instead.
 */
const nodeFetch = (async (input: string | URL, init: RequestInit = {}) => {
  const body = typeof init.body === 'string' ? init.body : undefined;
  return new Promise((resolve, reject) => {
    const req = request(
      input.toString(),
      { method: init.method ?? 'GET', headers: init.headers as Record<string, string> },
      (res) => {
        let text = '';
        res.setEncoding('utf8');
        res.on('data', (chunk: string) => (text += chunk));
        res.on('end', () => {
          const status = res.statusCode ?? 0;
          resolve({ ok: status >= 200 && status < 300, status, json: async () => JSON.parse(text), text: async () => text });
        });
      },
    );
    req.on('error', () => reject(new TypeError('Network request failed')));
    req.end(body);
  });
}) as unknown as typeof fetch;

/** Where AuthKit redirects to, without following it. */
function redirectOf(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    get(url, (res) => {
      res.resume();
      if (res.headers.location) resolve(res.headers.location);
      else reject(new Error(`No redirect from ${url}: HTTP ${res.statusCode}`));
    }).on('error', reject);
  });
}

/** Stands in for the browser sheet: follows AuthKit's redirect back to the app as `email`. */
function signInAs(email: string, seen: string[] = []) {
  openAuthSession.mockImplementation(async (url) => {
    seen.push(url);
    return { type: 'success', url: await redirectOf(`${url}&login_hint=${encodeURIComponent(email)}`) };
  });
  return seen;
}

describe('native AuthKit client (against the WorkOS emulator)', () => {
  it('signs up with PKCE and keeps only the refresh token and account on the device', async () => {
    const seen = signInAs('sam@example.com');
    const client = createAuthClient(config);

    const user = await client.signIn('sign-up');

    expect(user).toMatchObject({ email: 'sam@example.com', firstName: 'Sam', lastName: 'Lee' });
    const url = new URL(seen[0]);
    expect(url.searchParams.get('screen_hint')).toBe('sign-up');
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    expect(url.searchParams.get('client_secret')).toBeNull();
    expect(openAuthSession.mock.calls[0][1]).toBe('dawa://callback');
    expect([...mockSecure.keys()].sort()).toEqual(['dawa.auth.account', 'dawa.auth.refreshToken']);
    const token = await client.getAccessToken();
    expect(readClaims(token).sid).toMatch(/^session_/);
  });

  it('restores the account after a restart and rotates the refresh token', async () => {
    signInAs('sam@example.com');
    await createAuthClient(config).signIn('sign-in');
    const firstRefreshToken = mockSecure.get('dawa.auth.refreshToken');

    const restarted = createAuthClient(config);
    expect(await restarted.restore()).toMatchObject({ email: 'sam@example.com' });
    const token = await restarted.getAccessToken();

    expect(readClaims(token).sid).toMatch(/^session_/);
    expect(mockSecure.get('dawa.auth.refreshToken')).not.toBe(firstRefreshToken);
  });

  it('signs out on this device when WorkOS refuses the saved session', async () => {
    signInAs('sam@example.com');
    await createAuthClient(config).signIn('sign-in');
    mockSecure.set('dawa.auth.refreshToken', 'revoked-or-made-up');

    const restarted = createAuthClient(config);
    const ended = new Promise<string>((resolve) => restarted.onSessionEnded(resolve));
    expect(await restarted.restore()).not.toBeNull();

    await expect(ended).resolves.toMatch(/session has ended/);
    expect(mockSecure.size).toBe(0);
  });

  it('stays signed in when WorkOS cannot be reached', async () => {
    signInAs('sam@example.com');
    await createAuthClient(config).signIn('sign-in');

    const offline = createAuthClient({ ...config, apiUrl: new URL('http://127.0.0.1:9') });
    const ended = jest.fn();
    offline.onSessionEnded(ended);
    expect(await offline.restore()).toMatchObject({ email: 'sam@example.com' });
    await expect(offline.getAccessToken()).rejects.toMatchObject({ transient: true });

    expect(ended).not.toHaveBeenCalled();
    expect(mockSecure.has('dawa.auth.refreshToken')).toBe(true);
  });

  it('asks for credentials on every sign-in, so the last account cannot sign itself back in', async () => {
    const seen = signInAs('sam@example.com');
    const client = createAuthClient(config);
    await client.signIn('sign-in');
    await client.signOut();
    expect(mockSecure.size).toBe(0);

    signInAs('alex@example.com', seen);
    expect(await client.signIn('sign-in')).toMatchObject({ email: 'alex@example.com' });
    expect(new URL(seen[0]).searchParams.get('max_age')).toBe('0');
    expect(new URL(seen[1]).searchParams.get('max_age')).toBe('0');
  });

  it('returns nothing when the person closes the sign-in page', async () => {
    openAuthSession.mockResolvedValue({ type: WebBrowser.WebBrowserResultType.CANCEL });
    expect(await createAuthClient(config).signIn('sign-in')).toBeNull();
    expect(mockSecure.size).toBe(0);
  });

  it('refuses a code meant for a different sign-in attempt', async () => {
    openAuthSession.mockImplementation(async (url) => {
      const location = new URL(await redirectOf(`${url}&login_hint=sam%40example.com`));
      location.searchParams.set('state', 'forged');
      return { type: 'success', url: location.toString() };
    });
    await expect(createAuthClient(config).signIn('sign-in')).rejects.toThrow(AuthError);
    expect(mockSecure.size).toBe(0);
  });

  it('forgets an account left in the iOS Keychain by an earlier install', async () => {
    signInAs('sam@example.com');
    await createAuthClient(config).signIn('sign-in');
    await AsyncStorage.clear(); // A reinstall wipes app storage, but not the Keychain.

    expect(await createAuthClient(config).restore()).toBeNull();
    expect(mockSecure.size).toBe(0);
  });
});
