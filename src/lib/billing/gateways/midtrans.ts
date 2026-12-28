import "server-only";

import QRCode from "qrcode";
import {
  buildMidtransCorePayload,
  parseMidtransCoreResponse,
  type MidtransCoreMethod,
  type MidtransCorePayment,
  type MidtransEwalletChannel,
  type MidtransVaBank,
} from "./midtrans-core";
import type { CheckoutInput, CheckoutResult } from "./types";

function midtransSnapBaseUrl(): string {
  return process.env.MIDTRANS_IS_PRODUCTION === "true"
    ? "https://app.midtrans.com"
    : "https://app.sandbox.midtrans.com";
}

function midtransApiBaseUrl(): string {
  return process.env.MIDTRANS_IS_PRODUCTION === "true"
    ? "https://api.midtrans.com"
    : "https://api.sandbox.midtrans.com";
}

export interface MidtransStatusResult {
  transactionId: string | null;
  transactionStatus: string;
  fraudStatus?: string;
  raw: Record<string, unknown>;
}

/** Queries the official Midtrans Status API for a transaction (sandbox or production). */
export async function getMidtransTransactionStatus(orderNo: string): Promise<MidtransStatusResult> {
  const serverKey = process.env.MIDTRANS_SERVER_KEY?.trim();
  if (!serverKey) {
    throw new Error("MIDTRANS_NOT_CONFIGURED");
  }

  const basicAuth = Buffer.from(`${serverKey}:`).toString("base64");
  const res = await fetch(
    `${midtransApiBaseUrl()}/v2/${encodeURIComponent(orderNo)}/status`,
    {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Basic ${basicAuth}`,
      },
      signal: AbortSignal.timeout(15_000),
    },
  );

  const raw = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    if (res.status === 404 || raw.status_code === "404") {
      return { transactionId: null, transactionStatus: "not_found", raw };
    }
    console.error("[midtrans] Status lookup failed:", res.status, JSON.stringify(raw).slice(0, 300));
    throw new Error("MIDTRANS_STATUS_FAILED");
  }

  return {
    transactionId: typeof raw.transaction_id === "string" ? raw.transaction_id : null,
    transactionStatus: typeof raw.transaction_status === "string" ? raw.transaction_status : "pending",
    fraudStatus: typeof raw.fraud_status === "string" ? raw.fraud_status : undefined,
    raw,
  };
}

export function isMidtransConfigured(): boolean {
  return Boolean(process.env.MIDTRANS_SERVER_KEY?.trim());
}

/** Creates a Midtrans Core API charge (`/v2/charge`) for custom in-modal payment UI. */
export async function createMidtransCoreCharge(
  input: CheckoutInput & {
    method: MidtransCoreMethod;
    vaBank?: MidtransVaBank;
    ewalletChannel?: MidtransEwalletChannel;
  },
): Promise<{ sessionId: string; payment: MidtransCorePayment }> {
  const serverKey = process.env.MIDTRANS_SERVER_KEY?.trim();
  if (!serverKey) {
    throw new Error("MIDTRANS_NOT_CONFIGURED");
  }

  const payload = buildMidtransCorePayload({
    orderNo: input.orderNo,
    totalMinor: input.totalMinor,
    taxMinor: input.taxMinor,
    gatewayFeeMinor: input.gatewayFeeMinor,
    taxLabel: input.taxLabel,
    description: input.description,
    customerName: input.customerName,
    customerEmail: input.customerEmail,
    returnUrl: input.returnUrl,
    method: input.method,
    vaBank: input.vaBank,
    ewalletChannel: input.ewalletChannel,
  });

  const basicAuth = Buffer.from(`${serverKey}:`).toString("base64");
  const res = await fetch(`${midtransApiBaseUrl()}/v2/charge`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Basic ${basicAuth}`,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(15_000),
  });

  const raw = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  const statusCode = typeof raw.status_code === "string" ? raw.status_code : "";
  if (!res.ok || !statusCode.startsWith("20")) {
    console.error("[midtrans] Core charge failed:", res.status, JSON.stringify(raw).slice(0, 300));
    throw new Error("MIDTRANS_CORE_CHARGE_FAILED");
  }

  let qrDataUrl: string | null = null;
  if (typeof raw.qr_string === "string" && raw.qr_string.length > 0) {
    qrDataUrl = await QRCode.toDataURL(raw.qr_string, { width: 280, margin: 1 });
  }

  return {
    sessionId: typeof raw.transaction_id === "string" ? raw.transaction_id : input.orderNo,
    payment: parseMidtransCoreResponse(raw, {
      orderNo: input.orderNo,
      method: input.method,
      vaBank: input.vaBank,
      ewalletChannel: input.ewalletChannel,
      totalMinor: input.totalMinor,
      creditAmountMinor: input.creditAmountMinor ?? input.subtotalMinor,
      qrDataUrl,
    }),
  };
}

/** Cancels a pending Midtrans transaction via `POST /v2/{orderId}/cancel`. */
export async function cancelMidtransTransaction(
  orderNo: string,
): Promise<{ ok: boolean; raw: Record<string, unknown> }> {
  const serverKey = process.env.MIDTRANS_SERVER_KEY?.trim();
  if (!serverKey) {
    throw new Error("MIDTRANS_NOT_CONFIGURED");
  }

  const basicAuth = Buffer.from(`${serverKey}:`).toString("base64");
  const res = await fetch(`${midtransApiBaseUrl()}/v2/${encodeURIComponent(orderNo)}/cancel`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      Authorization: `Basic ${basicAuth}`,
    },
    signal: AbortSignal.timeout(15_000),
  });

  const raw = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  const statusCode = typeof raw.status_code === "string" ? raw.status_code : "";
  if (
    res.ok ||
    res.status === 404 ||
    res.status === 412 ||
    statusCode === "404" ||
    statusCode === "412"
  ) {
    return { ok: true, raw };
  }

  console.error("[midtrans] Cancel failed:", res.status, JSON.stringify(raw).slice(0, 300));
  throw new Error("MIDTRANS_CANCEL_FAILED");
}

/** Creates a Midtrans Snap hosted checkout transaction for IDR top-ups. */
export async function createMidtransCheckout(input: CheckoutInput): Promise<CheckoutResult> {
  const serverKey = process.env.MIDTRANS_SERVER_KEY?.trim();
  if (!serverKey) {
    throw new Error("MIDTRANS_NOT_CONFIGURED");
  }

  const netItemPrice = Math.max(0, input.totalMinor - input.taxMinor - input.gatewayFeeMinor);
  const itemDetails: Array<{ id: string; price: number; quantity: number; name: string }> = [
    {
      id: "certify-credit",
      price: netItemPrice,
      quantity: 1,
      name: input.description.slice(0, 50),
    },
  ];
  if (input.taxMinor > 0) {
    itemDetails.push({
      id: "tax",
      price: input.taxMinor,
      quantity: 1,
      name: (input.taxLabel ?? "PPN").slice(0, 50),
    });
  }
  if (input.gatewayFeeMinor > 0) {
    itemDetails.push({
      id: "payment-fee",
      price: input.gatewayFeeMinor,
      quantity: 1,
      name: "Payment processing fee",
    });
  }

  const basicAuth = Buffer.from(`${serverKey}:`).toString("base64");
  const res = await fetch(`${midtransSnapBaseUrl()}/snap/v1/transactions`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Basic ${basicAuth}`,
    },
    body: JSON.stringify({
      transaction_details: {
        order_id: input.orderNo,
        gross_amount: input.totalMinor,
      },
      item_details: itemDetails,
      customer_details: {
        first_name: input.customerName.slice(0, 64),
        email: input.customerEmail,
      },
      callbacks: {
        finish: input.returnUrl,
        error: input.cancelUrl,
      },
      ...(input.enabledPayments && input.enabledPayments.length > 0
        ? { enabled_payments: [...input.enabledPayments] }
        : {}),
    }),
    signal: AbortSignal.timeout(15_000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    console.error("[midtrans] Snap transaction failed:", res.status, errText.slice(0, 300));
    throw new Error("MIDTRANS_REQUEST_FAILED");
  }

  const data = (await res.json()) as { token?: string; redirect_url?: string };
  if (!data.token || !data.redirect_url) {
    console.error("[midtrans] Missing token or redirect_url in Snap response");
    throw new Error("MIDTRANS_INVALID_RESPONSE");
  }

  return {
    provider: "midtrans",
    sessionId: data.token,
    redirectUrl: data.redirect_url,
  };
}
