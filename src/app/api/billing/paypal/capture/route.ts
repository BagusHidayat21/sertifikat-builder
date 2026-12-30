import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkTenantAccess, getSupabaseAdmin, requireUser } from "@/lib/auth/server-auth";
import { capturePayPalOrder, isPayPalConfigured } from "@/lib/billing/gateways/paypal";
import { sendTopupReceiptNotification } from "@/lib/billing/notify-topup";
import { checkRateLimit } from "@/lib/security/rate-limit";

const bodySchema = z.object({
  orderNo: z.string().trim().min(5).max(64),
  paypalOrderId: z.string().trim().min(5).max(64),
});

/**
 * POST /api/billing/paypal/capture  { orderNo, paypalOrderId }
 *
 * TENANT (owner only): captures an approved PayPal order when the buyer returns
 * to `/org/[org]/billing` (works on localhost sandbox without requiring a public webhook tunnel).
 */
export async function POST(request: NextRequest) {
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;

  if (!isPayPalConfigured()) {
    return NextResponse.json({ error: "PayPal gateway is not configured" }, { status: 503 });
  }

  try {
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    const { orderNo, paypalOrderId } = parsed.data;
    const admin = getSupabaseAdmin();
    const { data: order } = await admin
      .from("topup_orders")
      .select("id, tenant_id, provider, provider_session_id, status, currency")
      .eq("order_no", orderNo)
      .maybeSingle();

    if (!order || order.provider !== "paypal" || order.provider_session_id !== paypalOrderId) {
      return NextResponse.json({ error: "Top-up order not found" }, { status: 404 });
    }

    const access = await checkTenantAccess(auth.ctx, order.tenant_id, ["owner"]);
    if (!access.ok) return access.response;

    const rl = checkRateLimit(`paypal-capture:${order.tenant_id}`, 20, 60_000);
    if (!rl.ok) {
      return NextResponse.json(
        { error: "Too many requests" },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
      );
    }

    if (order.status === "paid") {
      return NextResponse.json({ ok: true, alreadyPaid: true });
    }

    const capture = await capturePayPalOrder(paypalOrderId);
    if (capture.status.toUpperCase() !== "COMPLETED") {
      return NextResponse.json({ error: "Payment is not completed yet" }, { status: 409 });
    }

    const { data, error } = await admin.rpc("apply_topup_payment", {
      p_provider: "paypal",
      p_provider_event_id: `capture:${paypalOrderId}`,
      p_order_no: orderNo,
      p_payload: capture.raw,
    });

    if (error) {
      console.error("[billing/paypal/capture] apply_topup_payment failed:", error.message);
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
        console.error("[billing/paypal/capture] receipt email failed:", notifyErr);
      }
    }
    return NextResponse.json({
      ok: true,
      alreadyPaid: !row?.applied,
      balanceAfterMinor: Number(row?.balance_after_minor ?? 0),
      currency: String(row?.currency ?? order.currency),
    });
  } catch (err) {
    console.error("[billing/paypal/capture] error:", err);
    return NextResponse.json({ error: "Failed to capture PayPal payment" }, { status: 502 });
  }
}
