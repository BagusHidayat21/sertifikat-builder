import type { CurrencyCode } from "@/lib/i18n/format";

export type PayPalEventStatus = "paid" | "failed" | "refunded" | "ignore";

/** Formats integer minor currency units into PayPal decimal string (`2000` -> `"20.00"`). */
export function formatPayPalAmount(minor: number, currency: CurrencyCode): string {
  if (currency === "IDR") {
    return String(Math.round(minor));
  }
  return (minor / 100).toFixed(2);
}

/** Maps PayPal webhook event types into canonical order status transitions. */
export function mapPayPalEventStatus(eventType: string | undefined): PayPalEventStatus {
  const type = (eventType ?? "").toUpperCase();
  if (type === "PAYMENT.CAPTURE.COMPLETED" || type === "CHECKOUT.ORDER.COMPLETED") {
    return "paid";
  }
  if (type === "PAYMENT.CAPTURE.DENIED" || type === "PAYMENT.CAPTURE.DECLINED") {
    return "failed";
  }
  if (type === "PAYMENT.CAPTURE.REFUNDED" || type === "PAYMENT.CAPTURE.REVERSED") {
    return "refunded";
  }
  return "ignore";
}
