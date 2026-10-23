import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin, requireUser } from "@/lib/auth/server-auth";

// The profile always belongs to the caller: the email comes from the verified token,
// never from the query string or body (prevents reading/editing other users' profiles).

const PROFILE_COLUMNS =
  "id, email, full_name, username, gender, avatar_url, role, created_at, updated_at";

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
  avatar_url: z.union([z.literal(""), z.url({ protocol: /^https$/ }).max(2048)]).nullish(),
});

export async function GET(request: NextRequest) {
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;

  try {
    const { data: profile, error } = await getSupabaseAdmin()
      .from("email_whitelist")
      .select(PROFILE_COLUMNS)
      .eq("email", auth.ctx.email)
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
      .from("email_whitelist")
      .select("id, username")
      .eq("email", auth.ctx.email)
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
        .from("email_whitelist")
        .select("id")
        .eq("username", updates.username)
        .neq("id", currentProfile.id)
        .maybeSingle();

      if (existingUser) {
        return NextResponse.json({ error: "Username is already taken" }, { status: 409 });
      }
    }

    const { data: updatedProfile, error: updateError } = await supabase
      .from("email_whitelist")
      .update(updates)
      .eq("id", currentProfile.id)
      .select(PROFILE_COLUMNS)
      .single();

    if (updateError) {
      console.error("Profile update failed:", updateError);
      return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
    }

    return NextResponse.json({ success: true, data: updatedProfile });
  } catch (err: unknown) {
    console.error("Profile PATCH error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
