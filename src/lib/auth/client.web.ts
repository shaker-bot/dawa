/**
 * Sign-in in the browser, using WorkOS's own AuthKit JS SDK. It redirects to AuthKit's hosted page
 * and back to this site's origin, exchanges the code with PKCE, and refreshes the session.
 *
 * Where the session is kept: on localhost (and with EXPO_PUBLIC_WORKOS_DEV_MODE=true) in local
 * storage; otherwise in a cookie set by the WorkOS API, which browsers only keep when the API is on
 * a custom authentication domain of this site (EXPO_PUBLIC_WORKOS_API_URL). See the README.
 */
import { createClient } from '@workos-inc/authkit-js';

import type { AuthConfig } from './config';
import type { AuthClient } from './types';
import { AuthError, type AuthUser, requireFreshSignIn } from './workos';

type AuthKit = Awaited<ReturnType<typeof createClient>>;
type AuthKitUser = NonNullable<ReturnType<AuthKit['getUser']>>;

function toUser(user: AuthKitUser): AuthUser {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName ?? null,
    lastName: user.lastName ?? null,
    profilePictureUrl: user.profilePictureUrl ?? null,
    emailVerified: user.emailVerified ?? false,
  };
}

export function createAuthClient(config: AuthConfig): AuthClient {
  let authkit: AuthKit | undefined;
  const listeners = new Set<(reason: string) => void>();
  const https = config.apiUrl.protocol === 'https:';

  async function client(): Promise<AuthKit> {
    authkit ??= await createClient(config.clientId, {
      apiHostname: config.apiUrl.hostname,
      https,
      port: config.apiUrl.port ? Number(config.apiUrl.port) : undefined,
      redirectUri: window.location.origin,
      ...(config.devMode !== undefined && { devMode: config.devMode }),
      onRefreshFailure: () => {
        for (const listener of listeners) listener('Your session has ended. Please sign in again.');
      },
    });
    return authkit;
  }

  return {
    async restore() {
      try {
        // Also finishes a sign-in when the page has just come back from AuthKit with a code.
        const user = (await client()).getUser();
        return user ? toUser(user) : null;
      } catch (error) {
        authkit = undefined;
        throw new AuthError(error instanceof Error ? error.message : 'Sign-in failed. Please try again.');
      }
    },

    async signIn(screen) {
      const kit = await client();
      // getSignInUrl stores the PKCE verifier, then returns AuthKit's address. The SDK's own
      // signIn() cannot set max_age, so the last browser session would skip the form.
      const url = screen === 'sign-up' ? await kit.getSignUpUrl() : await kit.getSignInUrl();
      window.location.assign(requireFreshSignIn(url));
      // The browser is now on its way to AuthKit's page.
      return new Promise<AuthUser | null>(() => undefined);
    },

    async signOut({ endSession = true } = {}) {
      const kit = await client();
      if (!endSession) {
        // Clears the stored session and stays on this page.
        await kit.signOut({ navigate: false }).catch(() => undefined);
        return;
      }
      // Clears the stored session, then goes to WorkOS to end it, which returns to this site.
      kit.signOut({ returnTo: window.location.origin });
    },

    async getAccessToken() {
      return (await client()).getAccessToken();
    },

    onSessionEnded(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
