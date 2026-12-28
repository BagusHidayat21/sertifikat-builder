import { createHash, timingSafeEqual } from "node:crypto";

export type MidtransMappedStatus = "paid" | "failed" | "expired" | "pending";

/** Verifies Midtrans SHA-512 notification signature with constant-time comparison. */
export function verifyMidtransSignature(
  orderId: string,
  statusCode: string,
  grossAmount: string,
  signatureKey: string,
  serverKey: string,
): boolean {
  if (!orderId || !statusCode || !grossAmount || !signatureKey || !serverKey) return false;
  const expected = createHash("sha512")
    .update(`${orderId}${statusCode}${grossAmount}${serverKey}`)
    .digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signatureKey.trim().toLowerCase(), "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/** Maps Midtrans `transaction_status` + `fraud_status` into canonical order status. */
export function mapMidtransStatus(
  transactionStatus: string | undefined,
  fraudStatus?: string | undefined,
): MidtransMappedStatus {
  const status = (transactionStatus ?? "").toLowerCase();
  const fraud = (fraudStatus ?? "").toLowerCase();

  if (status === "settlement") return "paid";
  if (status === "capture") return fraud === "accept" || fraud === "" ? "paid" : "pending";
  if (status === "expire") return "expired";
  if (status === "deny" || status === "cancel" || status === "failure") return "failed";
  return "pending";
}
