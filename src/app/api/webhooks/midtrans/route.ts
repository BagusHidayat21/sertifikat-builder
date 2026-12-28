import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/auth/server-auth";
import { mapMidtransStatus, verifyMidtransSignature } from "@/lib/billing/gateways/midtrans-helpers";
import { sendTopupReceiptNotification } from "@/lib/billing/notify-topup";

/**
 * POST /api/webhooks/midtrans
 *
 * PUBLIC: Midtrans Snap/Core payment notification webhook.
 * Authenticity is enforced via SHA-512 signature (`order_id + status_code + gross_amount + server_key`).
 */
export async function POST(request: NextRequest) {
  const serverKey = process.env.MIDTRANS_SERVER_KEY?.trim();
  if (!serverKey) {
    return NextResponse.json({ error: "Midtrans webhook is not configured" }, { status: 503 });
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const orderId = String(body.order_id ?? "");
  const statusCode = String(body.status_code ?? "");
  const grossAmount = String(body.gross_amount ?? "");
  const signatureKey = String(body.signature_key ?? "");
  const transactionId = String(body.transaction_id ?? `${orderId}:${statusCode}:${String(body.transaction_status ?? "")}`);

  if (!verifyMidtransSignature(orderId, statusCode, grossAmount, signatureKey, serverKey)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const mapped = mapMidtransStatus(
    typeof body.transaction_status === "string" ? body.transaction_status : undefined,
    typeof body.fraud_status === "string" ? body.fraud_status : undefined,
  );

  const admin = getSupabaseAdmin();
  if (mapped === "paid") {
    const { data, error } = await admin.rpc("apply_topup_payment", {
      p_provider: "midtrans",
      p_provider_event_id: transactionId,
      p_order_no: orderId,
      p_payload: body,
    });
    if (error) {
      console.error("[webhooks/midtrans] apply_topup_payment failed:", error.message);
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
          console.error("[webhooks/midtrans] receipt email failed:", notifyErr);
        }
      }
    }
  } else if (mapped === "failed" || mapped === "expired") {
    const { error } = await admin.rpc("mark_topup_order_status", {
      p_provider: "midtrans",
      p_provider_event_id: transactionId,
      p_order_no: orderId,
      p_status: mapped,
      p_payload: body,
    });
    if (error) {
      console.error("[webhooks/midtrans] mark_topup_order_status failed:", error.message);
      return NextResponse.json({ error: "Failed to update order" }, { status: 500 });
    }
  }

  return NextResponse.json({ ok: true });
}
