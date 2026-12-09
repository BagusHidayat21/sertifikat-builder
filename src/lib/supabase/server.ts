import "server-only";

import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Supabase client for public reads in Server Components (anon key, no session).
 *
 * Every query runs as the `anon` role, so RLS decides what is visible, exactly as it does for the
 * browser client on public pages. This is NOT the service role client: privileged access stays in
 * src/app/api/** through getSupabaseAdmin() (src/lib/auth/server-auth.ts).
 * For reads as the signed-in user, use createSessionServerClient() below.
 */
export function createPublicServerClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY must be set");
  }
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

/**
 * Supabase client acting as the signed-in user, from the session cookies (ADR 0007).
 *
 * Every query runs as `authenticated` with that user's id, so RLS limits it to their tenants.
 * In a Server Component cookies are read-only: a refreshed token cannot be written back there,
 * which is why `src/proxy.ts` refreshes the session before the page renders. In a Server Action
 * or Route Handler the refreshed cookies are written normally.
 */
export async function createSessionServerClient(): Promise<SupabaseClient> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY must be set");
  }
  const cookieStore = await cookies();
  return createServerClient(url, anonKey, {
    cookies: {
      encode: "tokens-only",
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called from a Server Component: the proxy has already refreshed the session.
        }
      },
    },
  });
}
