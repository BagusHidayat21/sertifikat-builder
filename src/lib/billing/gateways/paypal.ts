import "server-only";

import { formatPayPalAmount } from "./paypal-helpers";
import type { CheckoutInput, CheckoutResult } from "./types";

function paypalBaseUrl(): string {
  return process.env.PAYPAL_MODE?.trim().toLowerCase() === "live"
    ? "https://api-m.paypal.com"
    : "https://api-m.sandbox.paypal.com";
}

export function isPayPalConfigured(): boolean {
  return Boolean(process.env.PAYPAL_CLIENT_ID?.trim() && process.env.PAYPAL_CLIENT_SECRET?.trim());
}

async function fetchPayPalAccessToken(): Promise<string> {
  const clientId = process.env.PAYPAL_CLIENT_ID?.trim();
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    throw new Error("PAYPAL_NOT_CONFIGURED");
  }

  const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
  const res = await fetch(`${paypalBaseUrl()}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basicAuth}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
    signal: AbortSignal.timeout(15_000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    console.error("[paypal] OAuth token failed:", res.status, errText.slice(0, 300));
    throw new Error("PAYPAL_AUTH_FAILED");
  }

  const data = (await res.json()) as { access_token?: string };
  if (!data.access_token) throw new Error("PAYPAL_AUTH_FAILED");
  return data.access_token;
}

/** Creates a PayPal Orders v2 checkout order and returns the buyer approval URL. */
export async function createPayPalCheckout(input: CheckoutInput): Promise<CheckoutResult> {
  const accessToken = await fetchPayPalAccessToken();
  const value = formatPayPalAmount(input.totalMinor, input.currency);

  const res = await fetch(`${paypalBaseUrl()}/v2/checkout/orders`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [
        {
          reference_id: input.orderNo,
          custom_id: input.orderNo,
          description: input.description.slice(0, 127),
          amount: {
            currency_code: input.currency,
            value,
          },
        },
      ],
      application_context: {
        brand_name: "Certivo",
        user_action: "PAY_NOW",
        return_url: input.returnUrl,
        cancel_url: input.cancelUrl,
      },
    }),
    signal: AbortSignal.timeout(15_000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    console.error("[paypal] Create order failed:", res.status, errText.slice(0, 300));
    throw new Error("PAYPAL_REQUEST_FAILED");
  }

  const data = (await res.json()) as {
    id?: string;
    links?: Array<{ rel?: string; href?: string }>;
  };
  const approveUrl = data.links?.find((link) => link.rel === "approve")?.href;
  if (!data.id || !approveUrl) {
    console.error("[paypal] Missing id or approve link in order response");
    throw new Error("PAYPAL_INVALID_RESPONSE");
  }

  return {
    provider: "paypal",
    sessionId: data.id,
    redirectUrl: approveUrl,
  };
}

/** Captures an approved PayPal order (used on return redirect & localhost sandbox testing). */
export async function capturePayPalOrder(
  paypalOrderId: string,
): Promise<{ status: string; raw: Record<string, unknown> }> {
  const accessToken = await fetchPayPalAccessToken();
  const res = await fetch(
    `${paypalBaseUrl()}/v2/checkout/orders/${encodeURIComponent(paypalOrderId)}/capture`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(15_000),
    },
  );

  const raw = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    console.error("[paypal] Capture failed:", res.status, JSON.stringify(raw).slice(0, 300));
    throw new Error("PAYPAL_CAPTURE_FAILED");
  }

  return { status: String(raw.status ?? ""), raw };
}

/** Verifies a PayPal webhook signature using PayPal's official verification API. */
export async function verifyPayPalWebhookSignature(
  headers: Headers,
  webhookEvent: Record<string, unknown>,
): Promise<boolean> {
  const webhookId = process.env.PAYPAL_WEBHOOK_ID?.trim();
  if (!webhookId) return false;

  const transmissionId = headers.get("paypal-transmission-id");
  const transmissionTime = headers.get("paypal-transmission-time");
  const transmissionSig = headers.get("paypal-transmission-sig");
  const certUrl = headers.get("paypal-cert-url");
  const authAlgo = headers.get("paypal-auth-algo");

  if (!transmissionId || !transmissionTime || !transmissionSig || !certUrl || !authAlgo) {
    return false;
  }

  const accessToken = await fetchPayPalAccessToken();
  const res = await fetch(`${paypalBaseUrl()}/v1/notifications/verify-webhook-signature`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      auth_algo: authAlgo,
      cert_url: certUrl,
      transmission_id: transmissionId,
      transmission_sig: transmissionSig,
      transmission_time: transmissionTime,
      webhook_id: webhookId,
      webhook_event: webhookEvent,
    }),
    signal: AbortSignal.timeout(15_000),
  });

  if (!res.ok) {
    console.error("[paypal] Webhook signature verification HTTP error:", res.status);
    return false;
  }

  const data = (await res.json().catch(() => null)) as { verification_status?: string } | null;
  return data?.verification_status === "SUCCESS";
}
