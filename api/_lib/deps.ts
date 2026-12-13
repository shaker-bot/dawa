/**
 * The real dependencies: Postgres (Neon on Vercel) through DATABASE_URL, and WorkOS.
 *
 * Environment variables, set in the Vercel project:
 * - DATABASE_URL: a Postgres connection string. Adding Neon from the Vercel Marketplace sets it,
 *   sometimes with a prefix (e.g. DAWA_DB_DATABASE_URL), which also works. Not the _UNPOOLED one.
 * - EXPO_PUBLIC_WORKOS_CLIENT_ID: the same client ID the app is built with.
 * - EXPO_PUBLIC_WORKOS_API_URL (optional): the same WorkOS API URL the app uses.
 * - WORKOS_API_KEY: secret, sk_... Used only to delete accounts. Never prefix it with EXPO_PUBLIC_.
 */
import { Pool } from 'pg';

import { type CareStore, ConfigError, type Deps, type SavedCare } from './handlers';
import { jwksFetcher, type TokenClaims, verifyAccessToken } from './token';

/** Verifies AuthKit access tokens when accounts are configured. Undefined when they are not. */
export function accessTokenVerifier(): ((token: string) => Promise<TokenClaims>) | undefined {
  const clientId = process.env.EXPO_PUBLIC_WORKOS_CLIENT_ID?.trim();
  if (!clientId) return undefined;
  const apiUrl = (process.env.EXPO_PUBLIC_WORKOS_API_URL?.trim() || 'https://api.workos.com').replace(/\/+$/, '');
  const keys = jwksFetcher(`${apiUrl}/sso/jwks/${encodeURIComponent(clientId)}`);
  return (token) => verifyAccessToken(token, keys);
}

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new ConfigError(`${name} is not set in this deployment's environment variables.`);
  return value;
}

export function postgresStore(pool: Pool): CareStore {
  let ready: Promise<unknown> | undefined;
  // Creates the one table on first use, so a new database needs no setup step.
  const setUp = () =>
    (ready ??= pool
      .query(
        `create table if not exists care_data (
           user_id text primary key,
           data jsonb not null,
           saved_at timestamptz not null,
           updated_at timestamptz not null default now()
         )`,
      )
      .catch((error) => {
        ready = undefined;
        throw error;
      }));

  return {
    async get(userId) {
      await setUp();
      const { rows } = await pool.query<{ data: unknown; saved_at: Date }>(
        'select data, saved_at from care_data where user_id = $1',
        [userId],
      );
      return rows[0] ? { data: rows[0].data, savedAt: rows[0].saved_at.toISOString() } : null;
    },
    async put(userId, care: SavedCare) {
      await setUp();
      const { rowCount } = await pool.query(
        `insert into care_data (user_id, data, saved_at) values ($1, $2, $3)
         on conflict (user_id) do update set data = excluded.data, saved_at = excluded.saved_at, updated_at = now()
         where care_data.saved_at <= excluded.saved_at`,
        [userId, JSON.stringify(care.data), care.savedAt],
      );
      return rowCount === 1;
    },
    async remove(userId) {
      await setUp();
      await pool.query('delete from care_data where user_id = $1', [userId]);
    },
  };
}

let deps: Deps | undefined;

export function defaultDeps(): Deps {
  if (deps) return deps;
  const verify = accessTokenVerifier();
  if (!verify) throw new ConfigError('EXPO_PUBLIC_WORKOS_CLIENT_ID is not set in this deployment\'s environment variables.');
  const apiUrl = (process.env.EXPO_PUBLIC_WORKOS_API_URL?.trim() || 'https://api.workos.com').replace(/\/+$/, '');
  // One connection per function instance; use Neon's pooled connection string.
  // Vercel's Neon integration may add a prefix, such as DAWA_DB_DATABASE_URL.
  const databaseUrl =
    process.env.DATABASE_URL?.trim() ||
    Object.entries(process.env).find(([name, value]) => name.endsWith('_DATABASE_URL') && value?.trim())?.[1]?.trim();
  if (!databaseUrl) throw new ConfigError('DATABASE_URL is not set in this deployment\'s environment variables.');
  const pool = new Pool({ connectionString: databaseUrl, max: 1 });

  deps = {
    verify,
    store: postgresStore(pool),
    async deleteUser(userId) {
      const response = await fetch(`${apiUrl}/user_management/users/${encodeURIComponent(userId)}`, {
        method: 'DELETE',
        headers: { authorization: `Bearer ${required('WORKOS_API_KEY')}` },
      });
      // 404: already gone, which is what was asked for.
      if (!response.ok && response.status !== 404) {
        throw new Error(`WorkOS user delete failed: ${response.status} ${await response.text()}`);
      }
    },
  };
  return deps;
}
