import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin, requireUser } from "@/lib/auth/server-auth";

/**
 * POST /api/subscription/demo
 *
 * Demo subscription (Rp0): upgrades the CALLER to owner. The target is always the
 * authenticated user's own email, never a value from the request.
 */
export async function POST(request: NextRequest) {
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;

  // TODO: verify payment here before granting owner when real billing exists.
  const { error } = await getSupabaseAdmin()
    .from("email_whitelist")
    .upsert(
      { email: auth.ctx.email, role: "owner", subscription: true },
      { onConflict: "email" },
    );

  if (error) {
    console.error("Demo subscription failed:", error);
    return NextResponse.json({ error: "Failed to process subscription" }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
