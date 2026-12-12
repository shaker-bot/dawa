/**
 * Sign-in on iOS and Android. AuthKit's hosted page opens in the system browser sheet
 * (ASWebAuthenticationSession on iOS, Custom Tabs on Android) and returns to dawa://callback.
 * The refresh token is kept in the Keychain or Keystore (expo-secure-store); the access token
 * only in memory. client.web.ts is the browser version.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';

import { type AuthConfig, NATIVE_REDIRECT_URI } from './config';
import type { AuthClient } from './types';
import {
  AuthError,
  type AuthUser,
  authorizeUrl,
  exchangeCode,
  isExpiring,
  logoutUrl,
  makeCodeChallenge,
  makeCodeVerifier,
  parseRedirect,
  readClaims,
  refreshSession,
  type ScreenHint,
  type Session,
  base64UrlEncode,
} from './workos';

const KEYS = {
  refreshToken: 'dawa.auth.refreshToken',
  account: 'dawa.auth.account',
} as const;
/** In AsyncStorage, which (unlike the iOS Keychain) is wiped when the app is uninstalled. */
const INSTALLED_FLAG = 'dawa-auth-installed';
const SIGNED_OUT_FLAG = 'dawa-auth-signed-out';

const secureOptions: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK };

/** Saved with the refresh token: who is signed in, and the WorkOS session (for sign-out). */
interface SavedAccount {
  user: AuthUser;
  sessionId?: string;
}

const sha256 = (data: Uint8Array<ArrayBuffer>) => Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, data);

export function createAuthClient(config: AuthConfig): AuthClient {
  let accessToken: string | undefined;
  let refreshing: Promise<Session> | undefined;
  const listeners = new Set<(reason: string) => void>();

  async function save(session: Session): Promise<void> {
    const account: SavedAccount = { user: session.user, sessionId: readClaims(session.accessToken).sid };
    // Refresh tokens are single-use, so the new one must be saved before it is relied on.
    await SecureStore.setItemAsync(KEYS.refreshToken, session.refreshToken, secureOptions);
    await SecureStore.setItemAsync(KEYS.account, JSON.stringify(account), secureOptions);
    accessToken = session.accessToken;
  }

  async function forget(): Promise<SavedAccount | null> {
    const account = await readAccount();
    accessToken = undefined;
    await SecureStore.deleteItemAsync(KEYS.refreshToken, secureOptions);
    await SecureStore.deleteItemAsync(KEYS.account, secureOptions);
    return account;
  }

  async function readAccount(): Promise<SavedAccount | null> {
    const raw = await SecureStore.getItemAsync(KEYS.account, secureOptions);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as SavedAccount;
    } catch {
      return null;
    }
  }

  /** One refresh at a time: a second concurrent one would spend the same single-use token. */
  function refresh(): Promise<Session> {
    refreshing ??= (async () => {
      const refreshToken = await SecureStore.getItemAsync(KEYS.refreshToken, secureOptions);
      if (!refreshToken) throw new AuthError('Not signed in.', { code: 'no_session' });
      const session = await refreshSession({ apiUrl: config.apiUrl, clientId: config.clientId, refreshToken });
      await save(session);
      return session;
    })().finally(() => {
      refreshing = undefined;
    });
    return refreshing;
  }

  /** Signs out locally when WorkOS says the session is no longer valid. Network errors are ignored. */
  async function endIfRejected(error: unknown): Promise<void> {
    if (error instanceof AuthError && !error.transient && error.code !== 'no_session') {
      await forget();
      for (const listener of listeners) listener('Your session has ended. Please sign in again.');
    }
  }

  return {
    async restore() {
      // The iOS Keychain survives an uninstall. Don't sign a reinstalled app into the old account.
      if (!(await AsyncStorage.getItem(INSTALLED_FLAG))) {
        await forget();
        await AsyncStorage.setItem(INSTALLED_FLAG, '1');
      }
      const account = await readAccount();
      if (!account) return null;
      refresh().catch(endIfRejected);
      return account.user;
    },

    async signIn(screen: ScreenHint) {
      const codeVerifier = makeCodeVerifier(Crypto.getRandomBytes);
      const state = base64UrlEncode(Crypto.getRandomBytes(16));
      // After a sign-out on this device, ask for credentials again so someone else can sign in.
      const askAgain = (await AsyncStorage.getItem(SIGNED_OUT_FLAG)) === '1';
      const url = authorizeUrl({
        apiUrl: config.apiUrl,
        clientId: config.clientId,
        redirectUri: NATIVE_REDIRECT_URI,
        codeChallenge: await makeCodeChallenge(codeVerifier, sha256),
        state,
        screenHint: screen,
        maxAge: askAgain ? 0 : undefined,
      });

      const result = await WebBrowser.openAuthSessionAsync(url, NATIVE_REDIRECT_URI, {
        // iOS: don't share cookies with Safari, so the next person on this phone isn't signed in as you.
        preferEphemeralSession: true,
      });
      if (result.type !== 'success') return null;

      const { code } = parseRedirect(result.url, state);
      const session = await exchangeCode({ apiUrl: config.apiUrl, clientId: config.clientId, code, codeVerifier });
      await save(session);
      await AsyncStorage.removeItem(SIGNED_OUT_FLAG);
      return session.user;
    },

    async signOut({ endSession = true } = {}) {
      const account = await forget();
      await AsyncStorage.setItem(SIGNED_OUT_FLAG, '1');
      // Ends the session at WorkOS too. Best effort: the device has already forgotten it.
      if (endSession && account?.sessionId) {
        fetch(logoutUrl(config.apiUrl, account.sessionId)).catch(() => undefined);
      }
    },

    async getAccessToken() {
      if (accessToken && !isExpiring(accessToken, Date.now())) return accessToken;
      try {
        return (await refresh()).accessToken;
      } catch (error) {
        await endIfRejected(error);
        throw error;
      }
    },

    onSessionEnded(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
