import type { AuthUser, ScreenHint } from './workos';

/** What the app needs from sign-in, the same on phones (client.ts) and the web (client.web.ts). */
export interface AuthClient {
  /**
   * Restores the saved session, if any. On phones this returns the saved account straight away so
   * the app works offline, and checks the session with WorkOS in the background.
   */
  restore(): Promise<AuthUser | null>;
  /**
   * Opens AuthKit's hosted page. On phones it resolves with the account, or null if the person
   * closed the page. On the web the page navigates away and comes back signed in.
   */
  signIn(screen: ScreenHint): Promise<AuthUser | null>;
  /**
   * Forgets the session on this device and ends it at WorkOS. With endSession false it only
   * forgets it, e.g. after the account was deleted and the session is already gone.
   */
  signOut(options?: { endSession?: boolean }): Promise<void>;
  /** A current access token, refreshed if needed. For calling a backend later. */
  getAccessToken(): Promise<string>;
  /** Called when WorkOS rejects the saved session (expired or revoked), so the app can sign out. */
  onSessionEnded(listener: (reason: string) => void): () => void;
}
