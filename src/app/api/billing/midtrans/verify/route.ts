import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkTenantAccess, getSupabaseAdmin, requireUser } from "@/lib/auth/server-auth";
import { getMidtransTransactionStatus, isMidtransConfigured } from "@/lib/billing/gateways/midtrans";
import { mapMidtransStatus } from "@/lib/billing/gateways/midtrans-helpers";
import { sendTopupReceiptNotification } from "@/lib/billing/notify-topup";
import { checkRateLimit } from "@/lib/security/rate-limit";

const bodySchema = z.object({
  orderNo: z.string().trim().min(5).max(64),
});

/**
 * POST /api/billing/midtrans/verify  { orderNo }
 *
 * TENANT (owner only): queries Midtrans Status API directly upon return redirect so
 * sandbox/localhost (without webhook tunnel) and production top-ups credit immediately,
 * while remaining 100% idempotent with `/api/webhooks/midtrans`.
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
      .select("id, tenant_id, provider, status, currency")
      .eq("order_no", orderNo)
      .maybeSingle();

    if (!order || order.provider !== "midtrans") {
      return NextResponse.json({ error: "Top-up order not found" }, { status: 404 });
    }

    const access = await checkTenantAccess(auth.ctx, order.tenant_id, ["owner"]);
    if (!access.ok) return access.response;

    const rl = checkRateLimit(`midtrans-verify:${order.tenant_id}`, 30, 60_000);
    if (!rl.ok) {
      return NextResponse.json(
        { error: "Too many requests" },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
      );
    }

    if (order.status === "paid") {
      return NextResponse.json({ ok: true, status: "paid", alreadyPaid: true });
    }

    const statusRes = await getMidtransTransactionStatus(orderNo);
    if (statusRes.transactionStatus === "not_found") {
      const { error } = await admin.rpc("mark_topup_order_status", {
        p_provider: "midtrans",
        p_provider_event_id: `cancelled:${orderNo}`,
        p_order_no: orderNo,
        p_status: "failed",
        p_payload: statusRes.raw,
      });
      if (error) {
        console.error("[billing/midtrans/verify] mark_topup_order_status failed:", error.message);
        return NextResponse.json({ error: "Failed to update order" }, { status: 500 });
      }
      return NextResponse.json({ ok: true, status: "cancelled" });
    }

    const mapped = mapMidtransStatus(statusRes.transactionStatus, statusRes.fraudStatus);
    const eventId = statusRes.transactionId || `verify:${orderNo}`;

    if (mapped === "paid") {
      const { data, error } = await admin.rpc("apply_topup_payment", {
        p_provider: "midtrans",
        p_provider_event_id: eventId,
        p_order_no: orderNo,
        p_payload: statusRes.raw,
      });
      if (error) {
        console.error("[billing/midtrans/verify] apply_topup_payment failed:", error.message);
        return NextResponse.json({ error: "Failed to credit wallet" }, { status: 500 });
      }
      const row = Array.isArray(data) ? data[0] : data;
      if (row?.applied && row?.invoice_no) {
        try {
          await sendTopupReceiptNotification(admin, {
            invoiceNo: String(row.invoice_no),
            tenantId: order.tenant_id,
            balanceAfterMinor: Number(row.balance_after_minor ?? 0),
          });
        } catch (notifyErr) {
          console.error("[billing/midtrans/verify] receipt email failed:", notifyErr);
        }
      }
      return NextResponse.json({
        ok: true,
        status: "paid",
        alreadyPaid: !row?.applied,
        balanceAfterMinor: Number(row?.balance_after_minor ?? 0),
        currency: String(row?.currency ?? order.currency),
      });
    }

    if (mapped === "failed" || mapped === "expired") {
      const { error } = await admin.rpc("mark_topup_order_status", {
        p_provider: "midtrans",
        p_provider_event_id: eventId,
        p_order_no: orderNo,
        p_status: mapped,
        p_payload: statusRes.raw,
      });
      if (error) {
        console.error("[billing/midtrans/verify] mark_topup_order_status failed:", error.message);
        return NextResponse.json({ error: "Failed to update order" }, { status: 500 });
      }
      return NextResponse.json({
        ok: true,
        status: statusRes.transactionStatus.toLowerCase() === "cancel" ? "cancelled" : mapped,
      });
    }

    return NextResponse.json({ ok: true, status: "pending" });
  } catch (err) {
    console.error("[billing/midtrans/verify] error:", err);
    return NextResponse.json({ error: "Failed to verify Midtrans payment" }, { status: 502 });
  }
}
