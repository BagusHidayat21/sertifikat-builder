import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/auth/server-auth";
import { isPayPalConfigured, verifyPayPalWebhookSignature } from "@/lib/billing/gateways/paypal";
import { mapPayPalEventStatus } from "@/lib/billing/gateways/paypal-helpers";
import { sendTopupReceiptNotification } from "@/lib/billing/notify-topup";

/**
 * POST /api/webhooks/paypal
 *
 * PUBLIC: PayPal Orders/Captures webhook handler.
 * Authenticity is enforced via PayPal's official Webhook Signature Verification API.
 */
export async function POST(request: NextRequest) {
  if (!isPayPalConfigured() || !process.env.PAYPAL_WEBHOOK_ID?.trim()) {
    return NextResponse.json({ error: "PayPal webhook is not configured" }, { status: 503 });
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const valid = await verifyPayPalWebhookSignature(request.headers, body);
  if (!valid) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const eventId = typeof body.id === "string" ? body.id : "";
  const eventType = typeof body.event_type === "string" ? body.event_type : undefined;
  const mapped = mapPayPalEventStatus(eventType);

  if (!eventId || mapped === "ignore") {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const resource = (body.resource ?? {}) as {
    custom_id?: unknown;
    purchase_units?: Array<{ reference_id?: unknown; custom_id?: unknown }>;
  };
  const orderNo =
    (typeof resource.custom_id === "string" && resource.custom_id) ||
    (typeof resource.purchase_units?.[0]?.custom_id === "string" &&
      resource.purchase_units[0].custom_id) ||
    (typeof resource.purchase_units?.[0]?.reference_id === "string" &&
      resource.purchase_units[0].reference_id) ||
    "";

  if (!orderNo) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const admin = getSupabaseAdmin();
  if (mapped === "paid") {
    const { data, error } = await admin.rpc("apply_topup_payment", {
      p_provider: "paypal",
      p_provider_event_id: eventId,
      p_order_no: orderNo,
      p_payload: body,
    });
    if (error) {
      console.error("[webhooks/paypal] apply_topup_payment failed:", error.message);
      return NextResponse.json({ error: "Failed to process payment" }, { status: 500 });
    }
    const row = Array.isArray(data) ? data[0] : data;
    if (row?.applied && row?.invoice_no && row?.order_id) {
      const { data: orderRow } = await admin
        .from("topup_orders")
        .select("tenant_id")
        .eq("id", row.order_id)
        .maybeSingle();
      if (orderRow?.tenant_id) {
        try {
          await sendTopupReceiptNotification(admin, {
            invoiceNo: String(row.invoice_no),
            tenantId: orderRow.tenant_id,
            balanceAfterMinor: Number(row.balance_after_minor ?? 0),
          });
        } catch (notifyErr) {
          console.error("[webhooks/paypal] receipt email failed:", notifyErr);
        }
      }
    }
  } else {
    const { error } = await admin.rpc("mark_topup_order_status", {
      p_provider: "paypal",
      p_provider_event_id: eventId,
      p_order_no: orderNo,
      p_status: mapped,
      p_payload: body,
    });
    if (error) {
      console.error("[webhooks/paypal] mark_topup_order_status failed:", error.message);
      return NextResponse.json({ error: "Failed to update order" }, { status: 500 });
    }
  }

  return NextResponse.json({ ok: true });
}
