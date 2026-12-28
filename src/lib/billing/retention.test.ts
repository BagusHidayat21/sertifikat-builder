import { describe, expect, it } from "vitest";
import { computeRetentionRenewalCost, isValidRetentionStatus } from "./retention";

describe("isValidRetentionStatus", () => {
  it("accepts only canonical retention statuses", () => {
    expect(isValidRetentionStatus("active")).toBe(true);
    expect(isValidRetentionStatus("expiring_soon")).toBe(true);
    expect(isValidRetentionStatus("grace_period")).toBe(true);
    expect(isValidRetentionStatus("archived")).toBe(true);
    expect(isValidRetentionStatus("deleted")).toBe(false);
    expect(isValidRetentionStatus("")).toBe(false);
    expect(isValidRetentionStatus(null)).toBe(false);
  });
});

describe("computeRetentionRenewalCost", () => {
  it("multiplies valid count by unit price and zeroes out billing-exempt tenants", () => {
    expect(computeRetentionRenewalCost(5, 2_000, false)).toBe(10_000);
    expect(computeRetentionRenewalCost(5, 2_000, true)).toBe(0);
    expect(computeRetentionRenewalCost(0, 2_000, false)).toBe(0);
    expect(computeRetentionRenewalCost(-3, 2_000, false)).toBe(0);
  });
});
