/**
 * @jest-environment node
 */
import { generateKeyPairSync, sign } from 'node:crypto';

import { type CareStore, type Deps, handleAccount, handleCare, type SavedCare } from '../handlers';
import { verifyAccessToken } from '../token';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'key_1', alg: 'RS256', use: 'sig' };
const other = generateKeyPairSync('rsa', { modulusLength: 2048 });

const b64 = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
function mint(claims: Record<string, unknown>, { kid = 'key_1', key = privateKey } = {}) {
  const head = `${b64({ alg: 'RS256', typ: 'JWT', kid })}.${b64(claims)}`;
  return `${head}.${sign('RSA-SHA256', Buffer.from(head), key).toString('base64url')}`;
}
const now = Math.floor(Date.now() / 1000);
const good = () => mint({ sub: 'user_sam', sid: 'session_1', exp: now + 300 });
const keys = jest.fn(async () => [jwk]);

describe('verifyAccessToken', () => {
  it('accepts a token signed by the environment key', async () => {
    await expect(verifyAccessToken(good(), keys)).resolves.toEqual({ userId: 'user_sam', sessionId: 'session_1' });
  });

  it('rejects a bad signature, an unknown key, an expired token and junk', async () => {
    await expect(verifyAccessToken(mint({ sub: 'u', exp: now + 300 }, { key: other.privateKey }), keys)).rejects.toThrow('signature');
    await expect(verifyAccessToken(mint({ sub: 'u', exp: now + 300 }, { kid: 'nope' }), keys)).rejects.toThrow('Unknown');
    await expect(verifyAccessToken(mint({ sub: 'u', exp: now - 120 }), keys)).rejects.toThrow('expired');
    await expect(verifyAccessToken('abc', keys)).rejects.toThrow('Malformed');
  });
});

function memoryStore(): CareStore & { rows: Map<string, SavedCare> } {
  const rows = new Map<string, SavedCare>();
  return {
    rows,
    async get(id) {
      return rows.get(id) ?? null;
    },
    async put(id, care) {
      const current = rows.get(id);
      if (current && current.savedAt > care.savedAt) return false;
      rows.set(id, care);
      return true;
    },
    async remove(id) {
      rows.delete(id);
    },
  };
}

function setup() {
  const store = memoryStore();
  const deleteUser = jest.fn(async () => undefined);
  const deps: Deps = { verify: (token) => verifyAccessToken(token, keys), store, deleteUser };
  const req = (method: string, path: string, body?: unknown, token: string | null = good()) =>
    new Request(`https://dawa.test${path}`, {
      method,
      headers: token ? { authorization: `Bearer ${token}` } : {},
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  return { store, deleteUser, deps, req };
}

describe('API handlers', () => {
  it('needs a valid token', async () => {
    const { deps, req } = setup();
    expect((await handleCare(req('GET', '/api/care', undefined, null), deps)).status).toBe(401);
    expect((await handleCare(req('GET', '/api/care', undefined, 'x.y.z'), deps)).status).toBe(401);
  });

  it('saves and returns the account data, refusing an older copy', async () => {
    const { deps, req } = setup();
    expect(await (await handleCare(req('GET', '/api/care'), deps)).json()).toEqual({ data: null, savedAt: null });

    const data = { state: { people: [{ id: 'p1' }] }, version: 1 };
    const put = await handleCare(req('PUT', '/api/care', { data, savedAt: '2026-12-12T10:00:00.000Z' }), deps);
    expect(put.status).toBe(200);
    expect(await (await handleCare(req('GET', '/api/care'), deps)).json()).toEqual({ data, savedAt: '2026-12-12T10:00:00.000Z' });

    const stale = await handleCare(req('PUT', '/api/care', { data: { state: {} }, savedAt: '2026-12-12T09:00:00.000Z' }), deps);
    expect(stale.status).toBe(409);
    expect((await handleCare(req('PUT', '/api/care', { data: 'x', savedAt: 'soon' }), deps)).status).toBe(400);
  });

  it('keeps accounts apart', async () => {
    const { deps, req } = setup();
    await handleCare(req('PUT', '/api/care', { data: { state: 1 }, savedAt: '2026-12-12T10:00:00.000Z' }), deps);
    const alex = mint({ sub: 'user_alex', exp: now + 300 });
    expect(await (await handleCare(req('GET', '/api/care', undefined, alex), deps)).json()).toEqual({ data: null, savedAt: null });
  });

  it('deletes the WorkOS user and the data', async () => {
    const { deps, req, store, deleteUser } = setup();
    await handleCare(req('PUT', '/api/care', { data: { state: 1 }, savedAt: '2026-12-12T10:00:00.000Z' }), deps);
    const res = await handleAccount(req('DELETE', '/api/account'), deps);
    expect(res.status).toBe(200);
    expect(deleteUser).toHaveBeenCalledWith('user_sam');
    expect(store.rows.size).toBe(0);
  });

  it('keeps the data when WorkOS refuses the delete', async () => {
    const { deps, req, store } = setup();
    await handleCare(req('PUT', '/api/care', { data: { state: 1 }, savedAt: '2026-12-12T10:00:00.000Z' }), deps);
    deps.deleteUser = async () => {
      throw new Error('nope');
    };
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    expect((await handleAccount(req('DELETE', '/api/account'), deps)).status).toBe(500);
    expect(store.rows.size).toBe(1);
  });
});

describe('server setup errors', () => {
  it('answers with the missing setting instead of crashing', async () => {
    const { ConfigError } = await import('../handlers');
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const res = await handleCare(new Request('https://dawa.test/api/care'), () => {
      throw new ConfigError('DATABASE_URL is not set.');
    });
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'Server setup: DATABASE_URL is not set.' });
  });
});
