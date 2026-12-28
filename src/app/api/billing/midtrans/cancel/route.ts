import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkTenantAccess, getSupabaseAdmin, requireUser } from "@/lib/auth/server-auth";
import {
  cancelMidtransTransaction,
  isMidtransConfigured,
} from "@/lib/billing/gateways/midtrans";
import { checkRateLimit } from "@/lib/security/rate-limit";

const bodySchema = z.object({
  orderNo: z.string().trim().min(5).max(64),
});

/**
 * POST /api/billing/midtrans/cancel  { orderNo }
 *
 * TENANT (owner only): cancels an active Midtrans Core API transaction and marks
 * the local `topup_orders` row as failed.
 */
export async function POST(request: NextRequest) {
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;

  if (!isMidtransConfigured()) {
    return NextResponse.json({ error: "Midtrans gateway is not configured" }, { status: 503 });
  }

  try {
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    const { orderNo } = parsed.data;
    const admin = getSupabaseAdmin();
    const { data: order } = await admin
      .from("topup_orders")
      .select("id, tenant_id, provider, status")
      .eq("order_no", orderNo)
      .maybeSingle();

    if (!order || order.provider !== "midtrans") {
      return NextResponse.json({ error: "Top-up order not found" }, { status: 404 });
    }

    const access = await checkTenantAccess(auth.ctx, order.tenant_id, ["owner"]);
    if (!access.ok) return access.response;

    const rl = checkRateLimit(`midtrans-cancel:${order.tenant_id}`, 30, 60_000);
    if (!rl.ok) {
      return NextResponse.json(
        { error: "Too many requests" },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
      );
    }

    if (order.status === "paid") {
      return NextResponse.json({ ok: false, error: "Order is already paid" }, { status: 409 });
    }

    const cancelRes = await cancelMidtransTransaction(orderNo);
    const { error } = await admin.rpc("mark_topup_order_status", {
      p_provider: "midtrans",
      p_provider_event_id: `cancel:${orderNo}`,
      p_order_no: orderNo,
      p_status: "failed",
      p_payload: cancelRes.raw,
    });
    if (error) {
      console.error("[billing/midtrans/cancel] mark_topup_order_status failed:", error.message);
      return NextResponse.json({ error: "Failed to cancel order" }, { status: 500 });
    }

    return NextResponse.json({ ok: true, status: "cancelled" });
  } catch (err) {
    console.error("[billing/midtrans/cancel] error:", err);
    return NextResponse.json({ error: "Failed to cancel Midtrans payment" }, { status: 502 });
  }
}
