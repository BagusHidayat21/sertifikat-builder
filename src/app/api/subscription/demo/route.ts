import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin, requireUser } from "@/lib/auth/server-auth";

/**
 * POST /api/subscription/demo
 *
 * Demo subscription (Rp0): upgrades the CALLER to owner. The target is always the
 * authenticated user's own account id, never a value from the request.
 */
export async function POST(request: NextRequest) {
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;

  // TODO: verify payment here before granting owner when real billing exists.
  const { error } = await getSupabaseAdmin()
    .from("profiles")
    .update({ role: "owner", subscription: true })
    .eq("id", auth.ctx.user.id);

  if (error) {
    console.error("Demo subscription failed:", error);
    return NextResponse.json({ error: "Failed to process subscription" }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
