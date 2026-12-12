import { create } from 'zustand';

import { createAuthClient } from '@/lib/auth/client';
import { type AuthConfig, authConfig } from '@/lib/auth/config';
import type { AuthClient } from '@/lib/auth/types';
import { AuthError, type AuthUser, type ScreenHint } from '@/lib/auth/workos';
import { clearReminders } from '@/lib/reminders';
import { closeCare, openCareFor, useCare } from '@/store/care';

/**
 * - loading: restoring a saved session
 * - signed-out: show the sign-in screen
 * - signed-in: an account's data is open
 * - disabled: no WorkOS client ID in this build; the app works without accounts, as before
 */
export type AuthStatus = 'loading' | 'signed-out' | 'signed-in' | 'disabled';

interface AuthState {
  status: AuthStatus;
  user: AuthUser | null;
  /** A message for the sign-in screen. */
  error?: string;
  busy: boolean;

  start(): Promise<void>;
  signIn(screen: ScreenHint): Promise<void>;
  signOut(): Promise<void>;
  /** For a backend call later. Throws when signed out. */
  getAccessToken(): Promise<string>;
}

function messageFor(error: unknown): string {
  if (error instanceof AuthError) return error.message;
  return 'Sign-in failed. Please try again.';
}

export function createAuthStore(config: AuthConfig | null, client: AuthClient | null) {
  let started: Promise<void> | undefined;

  return create<AuthState>()((set, get) => {
    async function open(user: AuthUser) {
      await openCareFor(user.id);
      const { settings, updateSettings } = useCare.getState();
      // "Given by" on dose records starts as the account's first name.
      if (!settings.caregiverName && user.firstName) updateSettings({ caregiverName: user.firstName });
      set({ status: 'signed-in', user, error: undefined });
    }

    async function close(error?: string) {
      closeCare();
      await clearReminders().catch(() => undefined);
      set({ status: 'signed-out', user: null, error });
    }

    client?.onSessionEnded((reason) => {
      if (get().status === 'signed-in') void close(reason);
    });

    return {
      status: config ? 'loading' : 'disabled',
      user: null,
      busy: false,

      start() {
        started ??= (async () => {
          if (!config || !client) {
            await openCareFor('');
            set({ status: 'disabled' });
            return;
          }
          try {
            const user = await client.restore();
            if (user) await open(user);
            else await close();
          } catch (error) {
            await close(messageFor(error));
          }
        })();
        return started;
      },

      async signIn(screen) {
        if (!client || get().busy) return;
        set({ busy: true, error: undefined });
        try {
          const user = await client.signIn(screen);
          if (user) await open(user);
        } catch (error) {
          set({ error: messageFor(error) });
        } finally {
          set({ busy: false });
        }
      },

      async signOut() {
        if (!client) return;
        await close();
        await client.signOut();
      },

      async getAccessToken() {
        if (!client || get().status !== 'signed-in') throw new AuthError('Not signed in.', { code: 'no_session' });
        return client.getAccessToken();
      },
    };
  });
}

export const useAuth = createAuthStore(authConfig, authConfig ? createAuthClient(authConfig) : null);
