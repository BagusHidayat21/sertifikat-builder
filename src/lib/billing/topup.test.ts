import { describe, expect, it } from "vitest";
import {
  computeGatewayFeeMinor,
  computePromoBenefit,
  computePromoDiscount,
  computeTopupBreakdown,
  deriveGatewayFeeMinor,
  GATEWAY_FEE_CONFIG,
  gatewayForCurrency,
  generateTopupOrderNo,
  MIDTRANS_FEE_VAT_MULTIPLIER,
  MIDTRANS_PAYMENT_METHOD_IDS,
  MIDTRANS_PAYMENT_METHODS,
} from "./topup";

describe("gatewayForCurrency", () => {
  it("routes IDR to Midtrans and all global currencies to PayPal", () => {
    expect(gatewayForCurrency("IDR")).toBe("midtrans");
    expect(gatewayForCurrency("USD")).toBe("paypal");
    expect(gatewayForCurrency("EUR")).toBe("paypal");
    expect(gatewayForCurrency("SGD")).toBe("paypal");
    expect(gatewayForCurrency("GBP")).toBe("paypal");
  });
});

describe("computeGatewayFeeMinor", () => {
  it("grosses up every Midtrans method (PPN 11% excluded only for QRIS/GoPay/ShopeePay) and PayPal USD", () => {
    const idrNet = 111_000;
    for (const methodId of MIDTRANS_PAYMENT_METHOD_IDS) {
      const fee = computeGatewayFeeMinor(idrNet, "IDR", methodId);
      const total = idrNet + fee;
      const cfg = MIDTRANS_PAYMENT_METHODS[methodId];
      const vatMultiplier = cfg.vatIncluded ? 1 : MIDTRANS_FEE_VAT_MULTIPLIER;
      const gatewayFee = ((total * cfg.rateBps) / 10_000 + cfg.fixedMinor) * vatMultiplier;
      expect(total - gatewayFee).toBeGreaterThanOrEqual(idrNet - 0.01);
    }

    expect(computeGatewayFeeMinor(idrNet, "IDR", "qris")).toBe(783);
    expect(computeGatewayFeeMinor(idrNet, "IDR", "ewallet")).toBe(2_266);
    expect(computeGatewayFeeMinor(idrNet, "IDR", "va")).toBe(4_440);
    expect(computeGatewayFeeMinor(idrNet, "IDR", "card")).toBe(5_986);

    const usdNet = 2_000;
    const usdFee = computeGatewayFeeMinor(usdNet, "USD");
    const usdTotal = usdNet + usdFee;
    const usdCfg = GATEWAY_FEE_CONFIG.USD;
    expect(usdTotal - (usdTotal * usdCfg.rateBps) / 10_000 - usdCfg.fixedMinor).toBeGreaterThanOrEqual(
      usdNet - 0.01,
    );
    expect(computeGatewayFeeMinor(0, "IDR")).toBe(0);
  });
});

describe("computeTopupBreakdown", () => {
  it("adds tax-exclusive PPN 11% + gross-up Midtrans fee for IDR while crediting full subtotal", () => {
    const b = computeTopupBreakdown("IDR", 100_000, 1100);
    expect(b.taxLabel).toBe("PPN 11%");
    expect(b.taxMinor).toBe(11_000);
    expect(b.gatewayFeeMinor).toBeGreaterThan(0);
    expect(b.totalMinor).toBe(111_000 + b.gatewayFeeMinor);
    expect(b.creditAmountMinor).toBe(100_000);
    expect(deriveGatewayFeeMinor(b.subtotalMinor, b.discountMinor, b.taxMinor, b.totalMinor)).toBe(
      b.gatewayFeeMinor,
    );
  });

  it("applies promo discount before PPN and gateway fee while crediting full subtotal", () => {
    const discount = computePromoDiscount(100_000, "percent", 20);
    expect(discount).toBe(20_000);
    const b = computeTopupBreakdown("IDR", 100_000, 1100, discount);
    expect(b.discountMinor).toBe(20_000);
    expect(b.taxMinor).toBe(8_800);
    expect(b.totalMinor).toBe(88_800 + b.gatewayFeeMinor);
    expect(b.creditAmountMinor).toBe(100_000);
  });

  it("caps fixed_minor discount at subtotal", () => {
    expect(computePromoDiscount(50_000, "fixed_minor", 75_000)).toBe(50_000);
  });

  it("supports bonus_percent (double credits) and bonus_fixed_minor without cutting price", () => {
    const doublePromo = computePromoBenefit(100_000, "bonus_percent", 100);
    expect(doublePromo).toEqual({ discountMinor: 0, bonusCreditMinor: 100_000 });
    const bDouble = computeTopupBreakdown(
      "IDR",
      100_000,
      1100,
      doublePromo.discountMinor,
      "qris",
      doublePromo.bonusCreditMinor,
    );
    expect(bDouble.taxMinor).toBe(11_000);
    expect(bDouble.bonusCreditMinor).toBe(100_000);
    expect(bDouble.creditAmountMinor).toBe(200_000);

    const fixedBonus = computePromoBenefit(100_000, "bonus_fixed_minor", 25_000);
    expect(fixedBonus).toEqual({ discountMinor: 0, bonusCreditMinor: 25_000 });
  });

  it("handles zero-tax global currencies with PayPal gross-up fee cleanly", () => {
    const b = computeTopupBreakdown("USD", 2_000, 0);
    expect(b.taxLabel).toBeNull();
    expect(b.taxMinor).toBe(0);
    expect(b.gatewayFeeMinor).toBeGreaterThan(0);
    expect(b.totalMinor).toBe(2_000 + b.gatewayFeeMinor);
    expect(b.creditAmountMinor).toBe(2_000);
  });

  it("supports custom package price, base credit, package bonus, and stacked promo", () => {
    const b = computeTopupBreakdown("IDR", 90_000, 1100, 10_000, "qris", 30_000, 100_000);
    expect(b.subtotalMinor).toBe(90_000);
    expect(b.baseCreditMinor).toBe(100_000);
    expect(b.discountMinor).toBe(10_000);
    expect(b.taxMinor).toBe(8_800);
    expect(b.bonusCreditMinor).toBe(30_000);
    expect(b.creditAmountMinor).toBe(130_000);
    expect(b.totalMinor).toBe(88_800 + b.gatewayFeeMinor);
  });
});

describe("generateTopupOrderNo", () => {
  it("formats TOP-YYYYMMDD-XXXXXXXX in uppercase hex", () => {
    const orderNo = generateTopupOrderNo(new Date("2026-12-28T01:00:00Z"));
    expect(orderNo).toMatch(/^TOP-20261228-[0-9A-F]{8}$/);
  });
});
