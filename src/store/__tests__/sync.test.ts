import AsyncStorage from '@react-native-async-storage/async-storage';

import type { CareApi, RemoteCare } from '@/lib/sync';

import { closeCare, flushCare, openCareFor, useCare } from '../care';

function fakeServer(initial: RemoteCare | null = null) {
  let saved = initial;
  let online = true;
  const api: CareApi = {
    get: jest.fn(async () => {
      if (!online) throw new Error('offline');
      return saved;
    }),
    put: jest.fn(async (care: RemoteCare) => {
      if (!online) throw new Error('offline');
      if (saved && saved.savedAt > care.savedAt) return false;
      saved = care;
      return true;
    }),
    deleteAccount: jest.fn(async () => undefined),
  };
  return {
    api,
    saved: () => saved,
    setOnline: (value: boolean) => {
      online = value;
    },
  };
}

const people = () => useCare.getState().people.map((p) => p.name);

beforeEach(async () => {
  closeCare();
  await AsyncStorage.clear();
});

describe('syncing care data with the server', () => {
  it('uploads changes and loads them on another device', async () => {
    const server = fakeServer();
    await openCareFor('user_sam', server.api);
    useCare.getState().addPerson({ name: 'Mom', allergies: [] });
    await flushCare();
    expect(server.saved()).toMatchObject({ data: { state: { people: [{ name: 'Mom' }] } } });

    // A new device: nothing stored locally.
    closeCare();
    await AsyncStorage.clear();
    await openCareFor('user_sam', server.api);
    expect(people()).toEqual(['Mom']);
  });

  it('keeps the newer of the device copy and the server copy', async () => {
    const server = fakeServer();
    await openCareFor('user_sam', server.api);
    useCare.getState().addPerson({ name: 'Mom', allergies: [] });
    await flushCare();
    closeCare();

    // Edited elsewhere later.
    const later = new Date(Date.now() + 60_000).toISOString();
    server.api.put({ data: { state: { ...server.saved()!.data as object, people: [] }, version: 1 }, savedAt: later });
    await openCareFor('user_sam', server.api);
    expect(people()).toEqual([]);
  });

  it('works offline and uploads the change when the account is next opened', async () => {
    const server = fakeServer();
    server.setOnline(false);
    await openCareFor('user_sam', server.api);
    useCare.getState().addPerson({ name: 'Dad', allergies: [] });
    await flushCare();
    expect(server.saved()).toBeNull();
    closeCare();

    server.setOnline(true);
    await openCareFor('user_sam', server.api);
    expect(people()).toEqual(['Dad']);
    await flushCare();
    expect(server.saved()).toMatchObject({ data: { state: { people: [{ name: 'Dad' }] } } });
  });

  it('uploads data saved on the device before syncing existed', async () => {
    await openCareFor('user_sam');
    useCare.getState().addPerson({ name: 'Grandma', allergies: [] });
    await new Promise((r) => setTimeout(r, 0));
    closeCare();
    await AsyncStorage.removeItem('dawa-care:user_sam:savedAt');

    const server = fakeServer();
    await openCareFor('user_sam', server.api);
    await flushCare();
    expect(server.saved()).toMatchObject({ data: { state: { people: [{ name: 'Grandma' }] } } });
  });

  it('never syncs the copy used when accounts are off', async () => {
    const server = fakeServer();
    await openCareFor('', server.api);
    useCare.getState().addPerson({ name: 'Mom', allergies: [] });
    await flushCare();
    expect(server.api.get).not.toHaveBeenCalled();
    expect(server.api.put).not.toHaveBeenCalled();
  });
});
