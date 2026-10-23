import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin, requireUser } from "@/lib/auth/server-auth";

// Marks the logged-in user's whitelist row as verified.
// The email comes from the verified token and the auth provider must have confirmed it.

export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.response;

  if (!auth.ctx.user.email_confirmed_at) {
    return NextResponse.json({ error: "Email is not confirmed." }, { status: 403 });
  }

  try {
    const { error } = await getSupabaseAdmin()
      .from("email_whitelist")
      .update({
        is_verified: true,
        updated_at: new Date().toISOString(),
      })
      .eq("email", auth.ctx.email);

    if (error) {
      console.error("Failed to mark user as verified:", error);
      return NextResponse.json({ error: "Failed to verify user." }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Unexpected error in /api/email-whitelist/verify:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
