/**
 * features/auth/service.ts
 *
 * All Supabase auth service functions, moved here from lib/supabase/auth.ts.
 * The old path (lib/supabase/auth.ts) is now a thin re-export barrel.
 *
 * Exports:
 *  - signInWithEmailPassword
 *  - authCallbackUrl, signInWithGoogle, signInWithGitHub
 *  - sendPasswordReset, updatePassword
 *  - getUserAccess, getUserRole (role + subscription from `profiles`)
 */

import { supabaseClient } from "@/lib/supabase/client";
import { authFetch } from "@/lib/api/auth-fetch";
import type { Role } from "@/features/auth/types";
import { normalizeRole } from "@/features/auth/roles";

export async function signInWithEmailPassword(email: string, password: string) {
  try {
    const { data, error } = await supabaseClient.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      if (process.env.NODE_ENV === "development") {
        console.error("Supabase auth error:", error);
      }
      if (
        error.message.toLowerCase().includes("invalid login") ||
        error.message.toLowerCase().includes("invalid credentials")
      ) {
        throw new Error("Invalid email or password.");
      } else if (error.message.toLowerCase().includes("email not confirmed")) {
        throw new Error("Please check your email and confirm your account before signing in.");
      } else if (error.message.toLowerCase().includes("too many requests")) {
        throw new Error("Too many login attempts. Please try again later.");
      } else if (error.message.toLowerCase().includes("refresh token")) {
        throw new Error("Session expired. Please sign in again.");
      }
      throw new Error(error.message);
    }

    return { user: data.user, session: data.session };
  } catch (err) {
    if (err instanceof Error) throw err;
    throw new Error("An unexpected authentication error occurred.");
  }
}

/**
 * Address of /auth/callback, where Supabase sends people back after Google sign-in or a password
 * reset link. `next` is the page to open afterwards (checked again by the callback page).
 * Production may override the base with NEXT_PUBLIC_AUTH_REDIRECT_URL; it has to be listed under
 * Authentication → URL Configuration → Redirect URLs in Supabase.
 */
export function authCallbackUrl(next?: string): string {
  const { hostname, origin } = window.location;
  const isLocalhost = hostname === "localhost" || hostname === "127.0.0.1";
  const base = isLocalhost
    ? `${origin}/auth/callback`
    : process.env.NEXT_PUBLIC_AUTH_REDIRECT_URL || `${origin}/auth/callback`;
  return next ? `${base}?next=${encodeURIComponent(next)}` : base;
}

/**
 * Starts Google or GitHub sign-in. Both come back through /auth/callback with the current page as
 * `next`, so a sign-in started on /masuk?next=/invite/abc ends on that invite.
 */
async function signInWithProvider(provider: "google" | "github") {
  // Relative on purpose: /auth/callback only follows same-origin paths.
  const currentUrl = window.location.pathname + window.location.search;
  const { data, error } = await supabaseClient.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: authCallbackUrl(currentUrl),
      queryParams: { prompt: "select_account" },
    },
  });
  if (error) throw new Error(error.message);
  return data;
}

export function signInWithGoogle() {
  return signInWithProvider("google");
}

export function signInWithGitHub() {
  return signInWithProvider("github");
}

/**
 * Emails a password reset link. The link opens /auth/callback, which signs the person in and
 * continues to /atur-ulang-sandi. Supabase answers the same whether or not the address has an
 * account, so the page can never reveal who is registered.
 */
export async function sendPasswordReset(email: string) {
  const { error } = await supabaseClient.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
    redirectTo: authCallbackUrl("/reset-password"),
  });
  if (error) throw new Error(error.message);
}

/**
 * Emails a one-time sign-in link (magic link). The link opens /auth/callback, which completes the
 * session and redirects to `next` (or /dashboard).
 */
export async function sendMagicLink(email: string, next?: string | null) {
  const { error } = await supabaseClient.auth.signInWithOtp({
    email: email.trim().toLowerCase(),
    options: {
      shouldCreateUser: false,
      emailRedirectTo: authCallbackUrl(next || "/dashboard"),
    },
  });
  if (error) throw new Error(error.message);
}

/**
 * Requests an email address change. Supabase emails a confirmation link (change-email template)
 * to the new address before updating the account.
 */
export async function requestEmailChange(newEmail: string) {
  const { error } = await supabaseClient.auth.updateUser(
    { email: newEmail.trim().toLowerCase() },
    { emailRedirectTo: authCallbackUrl("/account") },
  );
  if (error) throw new Error(error.message);
}

/** Sends a one-time reauthentication OTP code to the signed-in user's email. */
export async function requestReauthentication() {
  const { error } = await supabaseClient.auth.reauthenticate();
  if (error) throw new Error(error.message);
}

/** Sets a new password for the signed-in person (optionally with a reauthentication OTP nonce). */
export async function updatePassword(password: string, nonce?: string) {
  const payload: { password: string; nonce?: string } = { password };
  if (nonce?.trim()) payload.nonce = nonce.trim();
  const { error } = await supabaseClient.auth.updateUser(payload);
  if (error) throw new Error(error.message);
}

export type AccountAccess = { role: Role; hasSubscription: boolean };

/**
 * Reads the caller's role and subscription from `profiles` (RLS: a user can read only their own
 * row). The row is created by a database trigger at sign-up; if it is missing (older account, failed
 * trigger) /api/profile creates it, then we read again. A disabled account has no access.
 */
export async function getUserAccess(userId: string): Promise<AccountAccess> {
  const read = () =>
    supabaseClient
      .from("profiles")
      .select("role, subscription, is_active")
      .eq("id", userId)
      .maybeSingle();

  let { data, error } = await read();
  if (error) throw new Error(error.message);
  if (!data) {
    await authFetch("/api/profile").catch(() => null);
    ({ data, error } = await read());
    if (error) throw new Error(error.message);
  }
  if (!data || data.is_active === false) return { role: null, hasSubscription: false };
  return { role: normalizeRole(data.role), hasSubscription: data.subscription === true };
}

export async function getUserRole(userId: string): Promise<Role> {
  return (await getUserAccess(userId)).role;
}
