import "server-only";

import { cache } from "react";
import { getViewer } from "@/lib/auth/session";
import { createSessionServerClient } from "@/lib/supabase/server";

/** What the account page shows about the signed-in person. */
export interface AccountProfile {
  id: string;
  email: string;
  fullName: string;
  username: string | null;
  avatarUrl: string | null;
  provider: "email" | "google" | "github";
  createdAt: string | null;
}

const PROVIDERS = ["email", "google", "github"] as const;

/**
 * The viewer's own profile row (RLS: a user reads only their own). Null when signed out.
 * Writes go through PATCH /api/profile, because `profiles` is written by the server only.
 */
export const getMyProfile = cache(async (): Promise<AccountProfile | null> => {
  const viewer = await getViewer();
  if (!viewer) return null;

  const sb = await createSessionServerClient();
  const { data, error } = await sb
    .from("profiles")
    .select("full_name, username, avatar_url, auth_provider, created_at")
    .eq("id", viewer.id)
    .maybeSingle();
  if (error) throw new Error(`Loading the profile failed: ${error.message}`);

  const provider = PROVIDERS.find((value) => value === data?.auth_provider) ?? "email";
  return {
    id: viewer.id,
    email: viewer.email,
    fullName: (data?.full_name as string | undefined)?.trim() || "",
    username: (data?.username as string | null | undefined) ?? null,
    avatarUrl: viewer.avatarUrl,
    provider,
    createdAt: (data?.created_at as string | null | undefined) ?? null,
  };
});
