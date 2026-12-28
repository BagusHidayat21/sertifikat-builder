import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin, internalOnly } from "@/lib/auth/server-auth";

/**
 * POST /api/internal/retention-sweep
 * Protected by `x-internal-secret` (>= 32 chars). Intended for daily cron jobs.
 */
export async function POST(request: NextRequest) {
  const denied = internalOnly(request);
  if (denied) return denied;

  try {
    const admin = getSupabaseAdmin();
    const { data, error } = await admin.rpc("process_certificate_retention_sweep");
    if (error) {
      console.error("[internal/retention-sweep] RPC failed:", error.message);
      return NextResponse.json({ error: "Retention sweep failed" }, { status: 500 });
    }
    return NextResponse.json({ ok: true, result: data });
  } catch (err) {
    console.error("[internal/retention-sweep] unexpected error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
