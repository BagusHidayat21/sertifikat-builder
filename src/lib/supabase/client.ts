"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { Session, User } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL as string | undefined;
const supabaseAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string | undefined;

if (!supabaseUrl || !supabaseAnon) {
  console.warn(
    "Supabase env not set. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local",
  );
}

/**
 * The browser Supabase client. Only access/refresh tokens live in cookies (`encode: "tokens-only"`)
 * so `Set-Cookie` headers stay small enough for reverse-proxy header buffers; the `user` object
 * is stored in `localStorage`. PKCE, token refresh and reading the code from the URL are on by
 * default in a browser.
 *
 * During server rendering of client components this module also loads; it must not call auth
 * methods there (there is no `document.cookie`).
 */
export const supabaseClient = createBrowserClient(supabaseUrl ?? "", supabaseAnon ?? "", {
  cookies: {
    encode: "tokens-only",
  },
});

function isUserUnavailableProxy(user: User | null | undefined): boolean {
  return Boolean(
    user && (user as unknown as { __isUserNotAvailableProxy?: boolean }).__isUserNotAvailableProxy,
  );
}

/**
 * Resolves `session.user` safely when `encode: "tokens-only"` is active.
 * If `user` is already in `localStorage`, returns it synchronously without network calls.
 * If `localStorage` lacks the user (e.g. migrating from old cookies), refreshes the session once
 * to populate `userStorage` and shrink old chunked cookies, falling back to `getUser()`.
 */
export async function resolveSessionUser(session: Session | null): Promise<User | null> {
  if (!session) return null;
  if (!isUserUnavailableProxy(session.user)) return session.user;

  const { data: refreshed } = await supabaseClient.auth.refreshSession();
  if (refreshed.session?.user && !isUserUnavailableProxy(refreshed.session.user)) {
    return refreshed.session.user;
  }

  const { data: fetched } = await supabaseClient.auth.getUser();
  return fetched.user ?? null;
}

export async function getClientUser(): Promise<User | null> {
  const {
    data: { session },
    error,
  } = await supabaseClient.auth.getSession();
  if (error) throw new Error(`Failed to get session: ${error.message}`);
  return resolveSessionUser(session);
}
