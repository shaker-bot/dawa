/**
 * WorkOS AuthKit settings, read from public build-time environment variables.
 *
 * - EXPO_PUBLIC_WORKOS_CLIENT_ID (required to turn accounts on): the client ID of a WorkOS
 *   environment, such as client_01H... It is public by design; never put an API key (sk_...) here.
 * - EXPO_PUBLIC_WORKOS_API_URL (optional): where the WorkOS API is. Defaults to
 *   https://api.workos.com. Set it to a custom authentication domain in production on the web, or
 *   to http://localhost:4100 for the local WorkOS emulator.
 * - EXPO_PUBLIC_WORKOS_DEV_MODE (optional, web only): "true" keeps the web session in local
 *   storage instead of a cookie. It is on automatically on localhost. Use it only for testing a
 *   deployed site against a WorkOS staging environment, which cannot have a custom domain.
 *
 * Without a client ID the app runs as before, with everything stored on the device and no sign-in.
 */
export interface AuthConfig {
  clientId: string;
  apiUrl: URL;
  devMode?: boolean;
}

/** The scheme in app.json. Native sign-in returns to dawa://callback. */
export const APP_SCHEME = 'dawa';
export const NATIVE_REDIRECT_URI = `${APP_SCHEME}://callback`;

export function readAuthConfig(env: {
  clientId?: string;
  apiUrl?: string;
  devMode?: string;
}): AuthConfig | null {
  const clientId = env.clientId?.trim();
  if (!clientId) return null;
  if (clientId.startsWith('sk_')) {
    throw new Error('EXPO_PUBLIC_WORKOS_CLIENT_ID holds an API key. Use the client ID (client_...) instead.');
  }
  let apiUrl: URL;
  try {
    apiUrl = new URL(env.apiUrl?.trim() || 'https://api.workos.com');
  } catch {
    throw new Error(`EXPO_PUBLIC_WORKOS_API_URL is not a URL: ${env.apiUrl}`);
  }
  const devMode = env.devMode === undefined || env.devMode === '' ? undefined : env.devMode === 'true';
  return { clientId, apiUrl, devMode };
}

// Expo inlines EXPO_PUBLIC_ variables only when they are read with this exact dot notation.
export const authConfig = readAuthConfig({
  clientId: process.env.EXPO_PUBLIC_WORKOS_CLIENT_ID,
  apiUrl: process.env.EXPO_PUBLIC_WORKOS_API_URL,
  devMode: process.env.EXPO_PUBLIC_WORKOS_DEV_MODE,
});
