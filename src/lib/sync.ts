/**
 * Talks to Dawa's own API (the functions in /api, deployed with the website on Vercel), which keeps
 * each account's people, medicines, dose history and settings so they follow the account to other
 * devices.
 *
 * - On the web the API is on the same site, so no setting is needed.
 * - The iOS and Android apps need EXPO_PUBLIC_API_URL, the website's address, such as
 *   https://dawa.example.com. Without it they keep data on the device only, as before.
 * - EXPO_PUBLIC_API_URL also points the web app at another server, such as the local dev API.
 */
import { Platform } from 'react-native';

export interface RemoteCare {
  /** The zustand persist value: { state, version }. */
  data: unknown;
  savedAt: string;
}

export interface CareApi {
  get(): Promise<RemoteCare | null>;
  /** Saves; resolves false when the server has a newer copy. */
  put(care: RemoteCare): Promise<boolean>;
  deleteAccount(): Promise<void>;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/** Where the API is, or null when this build has none. */
export function readApiBase(envUrl: string | undefined, platform: string): string | null {
  const url = envUrl?.trim().replace(/\/+$/, '');
  if (url) return url;
  return platform === 'web' ? '' : null;
}

// Expo inlines EXPO_PUBLIC_ variables only when they are read with this exact dot notation.
export const apiBase = readApiBase(process.env.EXPO_PUBLIC_API_URL, Platform.OS);

const TIMEOUT_MS = 10_000;

export function createCareApi(base: string, getAccessToken: () => Promise<string>, fetchImpl: typeof fetch = fetch): CareApi {
  async function call(path: string, init: RequestInit = {}): Promise<Response> {
    const token = await getAccessToken();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      return await fetchImpl(`${base}${path}`, {
        ...init,
        signal: controller.signal,
        headers: { ...init.headers, authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      });
    } finally {
      clearTimeout(timer);
    }
  }

  async function fail(response: Response): Promise<never> {
    let message = `Request failed (${response.status}).`;
    try {
      const body = (await response.json()) as { error?: string };
      if (body.error) message = body.error;
    } catch {
      // Not JSON; keep the generic message.
    }
    throw new ApiError(message, response.status);
  }

  return {
    async get() {
      const response = await call('/api/care');
      if (!response.ok) return fail(response);
      const body = (await response.json()) as { data: unknown; savedAt: string | null };
      return body.data && body.savedAt ? { data: body.data, savedAt: body.savedAt } : null;
    },
    async put(care) {
      const response = await call('/api/care', { method: 'PUT', body: JSON.stringify(care) });
      if (response.status === 409) return false;
      if (!response.ok) return fail(response);
      return true;
    },
    async deleteAccount() {
      const response = await call('/api/account', { method: 'DELETE' });
      if (!response.ok) return fail(response);
    },
  };
}
