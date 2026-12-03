"use client";

import { createBrowserClient } from "@supabase/ssr";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL as string | undefined;
const supabaseAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string | undefined;

if (!supabaseUrl || !supabaseAnon) {
  console.warn(
    "Supabase env not set. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local",
  );
}

/**
 * The browser Supabase client. The session lives in cookies (ADR 0007), so Server Components,
 * Server Actions and `src/proxy.ts` see the same signed-in user. PKCE, token refresh and reading
 * the code from the URL are on by default in a browser.
 *
 * During server rendering of client components this module also loads; it must not call auth
 * methods there (there is no `document.cookie`).
 */
export const supabaseClient = createBrowserClient(supabaseUrl ?? "", supabaseAnon ?? "");
