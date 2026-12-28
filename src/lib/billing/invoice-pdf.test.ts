import { describe, expect, it } from "vitest";
import { renderInvoicePdf } from "./invoice-pdf";

describe("renderInvoicePdf", () => {
  it("generates a complete PDF for IDR top-up with discount, PPN 11%, paidAt, and countryCode", async () => {
    const bytes = await renderInvoicePdf({
      invoiceNo: "INV-TOP-20261228-AABBCCDD",
      orderNo: "TOP-20261228-AABBCCDD",
      issuedAt: "2026-12-28T02:00:00Z",
      paidAt: "2026-12-28T02:03:00Z",
      tenantName: "PT Universal Big Data",
      billingEmail: "billing@ubig.co.id",
      countryCode: "ID",
      taxId: "01.234.567.8-999.000",
      provider: "midtrans",
      currency: "IDR",
      subtotalMinor: 100_000,
      discountMinor: 10_000,
      taxLabel: "PPN 11%",
      taxMinor: 9_900,
      totalMinor: 99_900,
    });

    expect(bytes.length).toBeGreaterThan(800);
    expect(Buffer.from(bytes.subarray(0, 5)).toString("latin1")).toBe("%PDF-");
  });

  it("generates a valid PDF for zero-tax USD PayPal top-up", async () => {
    const bytes = await renderInvoicePdf({
      invoiceNo: "INV-TOP-20261228-11223344",
      orderNo: "TOP-20261228-11223344",
      issuedAt: "2026-12-28T02:00:00Z",
      tenantName: "Acme Corp",
      provider: "paypal",
      currency: "USD",
      subtotalMinor: 5_000,
      discountMinor: 0,
      taxMinor: 0,
      totalMinor: 5_000,
    });

    expect(bytes.length).toBeGreaterThan(800);
    expect(Buffer.from(bytes.subarray(0, 5)).toString("latin1")).toBe("%PDF-");
  });
});
