import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin, requireUser } from "@/lib/auth/server-auth";
import {
  cleanupUnusedProfileFiles,
  replacedBucketStoragePaths,
} from "@/lib/supabase/storage-cleanup";

// The profile always belongs to the caller: the account id comes from the verified token,
// never from the query string or body (prevents reading/editing other users' profiles).
// requireUser guarantees the profile row exists (it is created on first use if missing).

const PROFILE_COLUMNS =
  "id, email, full_name, username, gender, avatar_url, role, auth_provider, created_at, updated_at";

function isAllowedAvatarUrl(value: string): boolean {
  if (value === "") return true;
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return false;
  }
  const host = parsed.hostname.toLowerCase();
  if (
    process.env.NODE_ENV !== "production" &&
    (parsed.protocol === "http:" || parsed.protocol === "https:") &&
    (host === "localhost" || host === "127.0.0.1")
  ) {
    return true;
  }
  if (parsed.protocol !== "https:") return false;
  if (host === "lh3.googleusercontent.com") return true;
  if (host.endsWith(".supabase.co") || host.endsWith(".supabase.in")) return true;
  try {
    if (
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      host === new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname.toLowerCase()
    ) {
      return true;
    }
  } catch {
    /* ignore malformed env value */
  }
  return false;
}

const patchSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(100)
    .optional(),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, "Username must be at least 3 characters")
    .max(50)
    .regex(/^[a-z0-9_]+$/, "Username can only contain letters, numbers, and underscores")
    .optional(),
  gender: z.enum(["male", "female"]).optional(),
  avatar_url: z
    .string()
    .max(2048)
    .refine(isAllowedAvatarUrl, "Avatar URL host is not allowed")
    .nullish(),
});

export async function GET(request: NextRequest) {
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;

  try {
    const { data: profile, error } = await getSupabaseAdmin()
      .from("profiles")
      .select(PROFILE_COLUMNS)
      .eq("id", auth.ctx.user.id)
      .maybeSingle();

    if (error) {
      console.error("Profile fetch failed:", error);
      return NextResponse.json({ error: "Failed to load profile" }, { status: 500 });
    }
    if (!profile) {
      return NextResponse.json({ error: "Profile not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: profile });
  } catch (err: unknown) {
    console.error("Profile GET error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;

  try {
    const parsed = patchSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request body" },
        { status: 400 },
      );
    }
    const { full_name, username, gender, avatar_url } = parsed.data;
    const supabase = getSupabaseAdmin();

    // role / subscription / is_active are intentionally not updatable here.
    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (full_name !== undefined) updates.full_name = full_name;
    if (username !== undefined) updates.username = username;
    if (gender !== undefined) updates.gender = gender;
    if (avatar_url !== undefined) updates.avatar_url = avatar_url || null;

    const { data: currentProfile, error: profileError } = await supabase
      .from("profiles")
      .select("id, username, avatar_url")
      .eq("id", auth.ctx.user.id)
      .maybeSingle();

    if (profileError) {
      console.error("Profile lookup failed:", profileError);
      return NextResponse.json({ error: "Failed to load profile" }, { status: 500 });
    }
    if (!currentProfile) {
      return NextResponse.json({ error: "Profile not found" }, { status: 404 });
    }

    // Check username availability if changing username
    if (updates.username && updates.username !== currentProfile.username) {
      const { data: existingUser } = await supabase
        .from("profiles")
        .select("id")
        .ilike("username", String(updates.username))
        .neq("id", currentProfile.id)
        .maybeSingle();

      if (existingUser) {
        return NextResponse.json({ error: "Username is already taken" }, { status: 409 });
      }
    }

    const { data: updatedProfile, error: updateError } = await supabase
      .from("profiles")
      .update(updates)
      .eq("id", currentProfile.id)
      .select(PROFILE_COLUMNS)
      .single();

    if (updateError) {
      // 23505 = unique_violation: someone took the username between the check and the update.
      if (updateError.code === "23505") {
        return NextResponse.json({ error: "Username is already taken" }, { status: 409 });
      }
      console.error("Profile update failed:", updateError);
      return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
    }

    if (avatar_url !== undefined) {
      const replaced = replacedBucketStoragePaths(
        "profile",
        [currentProfile.avatar_url],
        [updatedProfile.avatar_url],
      );
      if (replaced.length > 0) {
        const cleanup = await cleanupUnusedProfileFiles(supabase, replaced);
        if (cleanup.error) {
          console.error("Profile old avatar cleanup failed:", cleanup.error);
        }
      }
    }

    return NextResponse.json({ success: true, data: updatedProfile });
  } catch (err: unknown) {
    console.error("Profile PATCH error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
