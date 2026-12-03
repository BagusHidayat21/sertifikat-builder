/**
 * Moving the session from localStorage to cookies (ADR 0007) without signing everybody out.
 *
 * Before the move, supabase-js kept the session as JSON under `sb-<project>-auth-token` in
 * localStorage. The first page load of the new build reads it once, hands the tokens to the
 * cookie-based client (`setSession`), then deletes every old `sb-*` key. Pure helpers live here so
 * they can be tested without a browser.
 */

type StorageLike = Pick<Storage, "length" | "key" | "getItem">;

export interface LegacySession {
  key: string;
  accessToken: string;
  refreshToken: string;
}

const SESSION_KEY = /^sb-.+-auth-token$/;

/** The stored session, if the old build left one behind and it holds both tokens. */
export function findLegacySession(storage: StorageLike): LegacySession | null {
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (!key || !SESSION_KEY.test(key)) continue;
    try {
      const value: unknown = JSON.parse(storage.getItem(key) ?? "null");
      const session =
        value && typeof value === "object" && "currentSession" in value
          ? (value as { currentSession: unknown }).currentSession
          : value;
      if (!session || typeof session !== "object") continue;
      const { access_token, refresh_token } = session as Record<string, unknown>;
      if (typeof access_token === "string" && typeof refresh_token === "string") {
        return { key, accessToken: access_token, refreshToken: refresh_token };
      }
    } catch {
      // Not JSON: not a session.
    }
  }
  return null;
}

/** Every `sb-*` key the old client wrote (session and PKCE code verifier). */
export function legacyAuthKeys(storage: StorageLike): string[] {
  const keys: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key?.startsWith("sb-")) keys.push(key);
  }
  return keys;
}
