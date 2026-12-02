import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Supabase client for public reads in Server Components (anon key, no session).
 *
 * Every query runs as the `anon` role, so RLS decides what is visible, exactly as it does for the
 * browser client on public pages. This is NOT the service role client: privileged access stays in
 * src/app/api/** through getSupabaseAdmin() (src/lib/auth/server-auth.ts).
 *
 * The browser keeps its session in localStorage, so the server cannot act as the signed-in user
 * yet. A cookie-based client (@supabase/ssr) is planned in docs/ROADMAP.md (phase 3).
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
