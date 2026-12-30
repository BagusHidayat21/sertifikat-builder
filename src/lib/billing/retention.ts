import { z } from "zod";

export const RETENTION_STATUSES = ["active", "expiring_soon", "grace_period", "archived"] as const;
export type RetentionStatus = (typeof RETENTION_STATUSES)[number];

const retentionStatusSchema = z.enum(RETENTION_STATUSES);

/** Returns true when `raw` is a valid certificate storage retention status. */
export function isValidRetentionStatus(raw: unknown): raw is RetentionStatus {
  return retentionStatusSchema.safeParse(raw).success;
}

/** Computes total cost in minor units for renewing N certificates for 10 more years. */
export function computeRetentionRenewalCost(
  count: number,
  unitPriceMinor: number,
  billingExempt: boolean,
): number {
  if (billingExempt) return 0;
  const safeCount = Math.max(0, Math.floor(Number.isFinite(count) ? count : 0));
  const safeUnit = Math.max(0, Math.round(Number.isFinite(unitPriceMinor) ? unitPriceMinor : 0));
  return safeCount * safeUnit;
}
