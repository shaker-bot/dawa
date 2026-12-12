import AsyncStorage from '@react-native-async-storage/async-storage';

import type { AuthConfig } from '@/lib/auth/config';
import type { AuthClient } from '@/lib/auth/types';
import { AuthError, type AuthUser } from '@/lib/auth/workos';

import { createAuthStore } from '../auth';
import { closeCare, useCare } from '../care';

const config: AuthConfig = { clientId: 'client_test', apiUrl: new URL('https://api.workos.com') };
const sam: AuthUser = {
  id: 'user_sam',
  email: 'sam@example.com',
  firstName: 'Sam',
  lastName: null,
  profilePictureUrl: null,
  emailVerified: true,
};

function fakeClient(overrides: Partial<AuthClient> = {}) {
  let ended: ((reason: string) => void) | undefined;
  const client: AuthClient = {
    restore: jest.fn(async () => null),
    signIn: jest.fn(async () => sam),
    signOut: jest.fn(async () => undefined),
    getAccessToken: jest.fn(async () => 'token'),
    onSessionEnded: (listener) => {
      ended = listener;
      return () => undefined;
    },
    ...overrides,
  };
  return { client, endSession: (reason: string) => ended?.(reason) };
}

beforeEach(async () => {
  closeCare();
  await AsyncStorage.clear();
});

describe('auth store', () => {
  it('runs without accounts when there is no client ID', async () => {
    const store = createAuthStore(null, null);
    await store.getState().start();
    expect(store.getState().status).toBe('disabled');
    useCare.getState().addPerson({ name: 'Mom', allergies: [] });
    expect(useCare.getState().people).toHaveLength(1);
  });

  it('opens the saved account and names its doses after the account', async () => {
    const { client } = fakeClient({ restore: jest.fn(async () => sam) });
    const store = createAuthStore(config, client);
    await store.getState().start();
    expect(store.getState()).toMatchObject({ status: 'signed-in', user: sam });
    expect(useCare.getState().settings.caregiverName).toBe('Sam');
  });

  it('shows sign-in when there is no saved account, then signs in', async () => {
    const { client } = fakeClient();
    const store = createAuthStore(config, client);
    await store.getState().start();
    expect(store.getState().status).toBe('signed-out');

    await store.getState().signIn('sign-up');
    expect(client.signIn).toHaveBeenCalledWith('sign-up');
    expect(store.getState()).toMatchObject({ status: 'signed-in', busy: false });
  });

  it('stays on sign-in with a message when sign-in fails, and quietly when it is cancelled', async () => {
    const signIn = jest.fn(async () => {
      throw new AuthError('Denied by your organization.');
    });
    const store = createAuthStore(config, fakeClient({ signIn }).client);
    await store.getState().start();
    await store.getState().signIn('sign-in');
    expect(store.getState()).toMatchObject({ status: 'signed-out', error: 'Denied by your organization.', busy: false });

    signIn.mockResolvedValueOnce(null as never);
    await store.getState().signIn('sign-in');
    expect(store.getState()).toMatchObject({ status: 'signed-out', error: undefined });
  });

  it('closes the account and clears it from memory on sign-out', async () => {
    const { client } = fakeClient({ restore: jest.fn(async () => sam) });
    const store = createAuthStore(config, client);
    await store.getState().start();
    useCare.getState().addPerson({ name: 'Mom', allergies: [] });

    await store.getState().signOut();
    expect(store.getState()).toMatchObject({ status: 'signed-out', user: null });
    expect(useCare.getState().people).toEqual([]);
    expect(client.signOut).toHaveBeenCalled();
  });

  it('signs out with a message when WorkOS ends the session', async () => {
    const { client, endSession } = fakeClient({ restore: jest.fn(async () => sam) });
    const store = createAuthStore(config, client);
    await store.getState().start();

    endSession('Your session has ended. Please sign in again.');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(store.getState()).toMatchObject({ status: 'signed-out', error: 'Your session has ended. Please sign in again.' });
  });

  it('deletes the account through the API, then forgets it on this device', async () => {
    const calls: { url: string; method: string; auth: string }[] = [];
    const fetchMock = jest.fn(async (url: string, init: RequestInit = {}) => {
      const headers = init.headers as Record<string, string>;
      calls.push({ url, method: init.method ?? 'GET', auth: headers.authorization });
      const body = init.method === 'DELETE' ? { deleted: true } : { data: null, savedAt: null };
      return new Response(JSON.stringify(body), { status: 200 });
    });
    const realFetch = global.fetch;
    global.fetch = fetchMock as unknown as typeof fetch;
    try {
      const { client } = fakeClient({ restore: jest.fn(async () => sam) });
      const store = createAuthStore(config, client, 'https://dawa.test');
      expect(store.getState().canDeleteAccount).toBe(true);
      await store.getState().start();
      useCare.getState().addPerson({ name: 'Mom', allergies: [] });

      await store.getState().deleteAccount();
      expect(calls).toContainEqual({ url: 'https://dawa.test/api/account', method: 'DELETE', auth: 'Bearer token' });
      expect(store.getState()).toMatchObject({ status: 'signed-out', user: null });
      expect(client.signOut).toHaveBeenCalledWith({ endSession: false });
      expect(await AsyncStorage.getItem('dawa-care:user_sam')).toBeNull();
    } finally {
      global.fetch = realFetch;
    }
  });

  it('cannot delete accounts without the API', () => {
    const { client } = fakeClient();
    expect(createAuthStore(config, client).getState().canDeleteAccount).toBe(false);
  });
});
