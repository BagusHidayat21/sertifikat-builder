import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/auth/server-auth";

const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Username must be at least 3 characters")
  .max(50, "Username must be less than 50 characters")
  .regex(/^[a-z0-9_]+$/, "Username can only contain lowercase letters, numbers, and underscores");

// PUBLIC: username availability check (returns only a boolean). An optional Bearer token makes
// the caller's own username count as available. The unique index on profiles.username is the
// real guard; PATCH /api/profile answers 409 if someone takes the name in between.
export async function GET(request: NextRequest) {
  const parsed = usernameSchema.safeParse(new URL(request.url).searchParams.get("username") ?? "");
  if (!parsed.success) {
    return NextResponse.json(
      { available: false, error: parsed.error.issues[0]?.message ?? "Invalid username" },
      { status: 400 },
    );
  }
  const username = parsed.data;

  try {
    const supabase = getSupabaseAdmin();

    let currentUserId: string | undefined;
    const header = request.headers.get("authorization") ?? "";
    if (header.startsWith("Bearer ")) {
      const { data } = await supabase.auth.getUser(header.slice(7).trim());
      currentUserId = data.user?.id;
    }

    let query = supabase.from("profiles").select("id").ilike("username", username).limit(1);
    if (currentUserId) query = query.neq("id", currentUserId);

    const { data, error } = await query;
    if (error) {
      console.error("Username availability lookup failed:", error);
      // Do not block the user on a lookup failure; the unique index still rejects a duplicate on save.
      return NextResponse.json({ available: true, username, warning: "Could not verify" });
    }

    return NextResponse.json({ available: !data || data.length === 0, username });
  } catch (err) {
    console.error("Error checking username availability:", err);
    return NextResponse.json({ available: true, username, warning: "Could not verify" });
  }
}
