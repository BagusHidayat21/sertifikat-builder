import { randomBytes } from "node:crypto";
import {
  SUPPORTED_CURRENCIES,
  type AppLanguage,
  type CurrencyCode,
} from "@/lib/i18n/format";

export type TopupGatewayProvider = "midtrans" | "paypal";

export const MINOR_PER_CREDIT_MAP: Record<CurrencyCode, number> = {
  IDR: 1000,
  USD: 25,
  EUR: 22.5,
  SGD: 32.5,
  GBP: 20,
};

export function normalizeCurrencyCode(raw: string | null | undefined): CurrencyCode {
  const upper = (raw ?? "").trim().toUpperCase();
  return (SUPPORTED_CURRENCIES as readonly string[]).includes(upper)
    ? (upper as CurrencyCode)
    : "USD";
}

export function minorToCreditUnits(amountMinor: number, currency: CurrencyCode): number {
  if (!Number.isFinite(amountMinor) || amountMinor === 0) return 0;
  return amountMinor / (MINOR_PER_CREDIT_MAP[currency] ?? MINOR_PER_CREDIT_MAP.USD);
}

export function formatCreditUnits(
  amountMinor: number,
  currency: CurrencyCode,
  language: AppLanguage,
): string {
  const credits = minorToCreditUnits(amountMinor, currency);
  const absFormatted = new Intl.NumberFormat(language === "id" ? "id-ID" : "en-US", {
    maximumFractionDigits: 2,
  }).format(Math.abs(credits));
  const unit = language === "id" ? "kredit" : Math.abs(credits) === 1 ? "credit" : "credits";
  return credits < 0 ? `-${absFormatted} ${unit}` : `${absFormatted} ${unit}`;
}

export const TOPUP_PRESETS_MINOR: Record<CurrencyCode, readonly number[]> = {
  IDR: [50_000, 100_000, 250_000, 500_000],
  USD: [2_000, 5_000, 10_000, 25_000],
  EUR: [2_000, 5_000, 10_000, 25_000],
  SGD: [2_500, 6_500, 13_000, 32_500],
  GBP: [2_000, 5_000, 10_000, 25_000],
};

export const MIN_TOPUP_MINOR: Record<CurrencyCode, number> = {
  IDR: 50_000,
  USD: 2_000,
  EUR: 2_000,
  SGD: 2_500,
  GBP: 2_000,
};

export const MAX_TOPUP_MINOR: Record<CurrencyCode, number> = {
  IDR: 50_000_000,
  USD: 500_000,
  EUR: 500_000,
  SGD: 650_000,
  GBP: 400_000,
};

export function gatewayForCurrency(currency: CurrencyCode): TopupGatewayProvider {
  return currency === "IDR" ? "midtrans" : "paypal";
}

export const MIDTRANS_PAYMENT_METHOD_IDS = ["qris", "va", "ewallet", "card"] as const;
export type MidtransPaymentMethod = (typeof MIDTRANS_PAYMENT_METHOD_IDS)[number];

/** 11% PPN applied on Midtrans gateway fees. */
export const MIDTRANS_FEE_VAT_MULTIPLIER = 1.11;

export interface MidtransPaymentMethodConfig {
  id: MidtransPaymentMethod;
  labelId: string;
  labelEn: string;
  /** Base Midtrans fee rate in basis points. */
  rateBps: number;
  /** Base Midtrans fixed fee in IDR. */
  fixedMinor: number;
  /** True when Midtrans already includes 11% PPN in the listed fee (QRIS, GoPay, ShopeePay). */
  vatIncluded: boolean;
  /** Midtrans Snap `enabled_payments` channel codes. */
  enabledPayments: readonly string[];
}

export const MIDTRANS_PAYMENT_METHODS: Record<MidtransPaymentMethod, MidtransPaymentMethodConfig> = {
  qris: {
    id: "qris",
    labelId: "QRIS",
    labelEn: "QRIS",
    rateBps: 70,
    fixedMinor: 0,
    vatIncluded: true,
    enabledPayments: ["other_qris"],
  },
  va: {
    id: "va",
    labelId: "VA Bank",
    labelEn: "Bank VA",
    rateBps: 0,
    fixedMinor: 4_000,
    vatIncluded: false,
    enabledPayments: ["bca_va", "bni_va", "bri_va", "echannel", "permata_va", "cimb_va", "other_va"],
  },
  ewallet: {
    id: "ewallet",
    labelId: "e-Wallet",
    labelEn: "e-Wallet",
    rateBps: 200,
    fixedMinor: 0,
    vatIncluded: true,
    enabledPayments: ["gopay", "shopeepay"],
  },
  card: {
    id: "card",
    labelId: "Kartu",
    labelEn: "Card",
    rateBps: 290,
    fixedMinor: 2_000,
    vatIncluded: false,
    enabledPayments: ["credit_card"],
  },
};

/**
 * Gateway fee configuration for gross-up pass-through so Certify receives 100% net.
 * - IDR (Midtrans): fallback QRIS base rate; per-method rates + 11% PPN live in `MIDTRANS_PAYMENT_METHODS`.
 * - Global (PayPal): 4.4% + fixed international fee per currency.
 */
export const GATEWAY_FEE_CONFIG: Record<CurrencyCode, { rateBps: number; fixedMinor: number }> = {
  IDR: { rateBps: 70, fixedMinor: 0 },
  USD: { rateBps: 440, fixedMinor: 30 },
  EUR: { rateBps: 440, fixedMinor: 35 },
  SGD: { rateBps: 440, fixedMinor: 50 },
  GBP: { rateBps: 440, fixedMinor: 30 },
};

/**
 * Gross-up fee so `gross - (gross * rate + fixed) >= netMinor`.
 * For IDR (Midtrans), applies 11% PPN only to methods where `vatIncluded` is false (excludes QRIS, GoPay, ShopeePay).
 */
export function computeGatewayFeeMinor(
  netMinor: number,
  currency: CurrencyCode,
  midtransMethod: MidtransPaymentMethod = "qris",
): number {
  if (!Number.isFinite(netMinor) || netMinor <= 0) return 0;
  if (currency === "IDR") {
    const cfg = MIDTRANS_PAYMENT_METHODS[midtransMethod] ?? MIDTRANS_PAYMENT_METHODS.qris;
    const vatMultiplier = cfg.vatIncluded ? 1 : MIDTRANS_FEE_VAT_MULTIPLIER;
    const effectiveRate = (cfg.rateBps / 10_000) * vatMultiplier;
    const effectiveFixed = cfg.fixedMinor * vatMultiplier;
    const denominator = 1 - effectiveRate;
    if (denominator <= 0) return 0;
    const gross = Math.ceil((netMinor + effectiveFixed) / denominator);
    return Math.max(0, gross - Math.round(netMinor));
  }
  const cfg = GATEWAY_FEE_CONFIG[currency] ?? GATEWAY_FEE_CONFIG.USD;
  const denominator = 1 - cfg.rateBps / 10_000;
  if (denominator <= 0) return 0;
  const gross = Math.ceil((netMinor + cfg.fixedMinor) / denominator);
  return Math.max(0, gross - Math.round(netMinor));
}

/** Derives persisted gateway fee from an invoice row without requiring a schema change. */
export function deriveGatewayFeeMinor(
  subtotalMinor: number,
  discountMinor: number,
  taxMinor: number,
  totalMinor: number,
): number {
  const netBeforeFee = Math.max(0, Math.round(subtotalMinor) - Math.round(discountMinor)) + Math.max(0, Math.round(taxMinor));
  return Math.max(0, Math.round(totalMinor) - netBeforeFee);
}

export type TopupPromoDiscountType =
  | "percent"
  | "fixed_minor"
  | "bonus_percent"
  | "bonus_fixed_minor";

export interface TopupBreakdown {
  currency: CurrencyCode;
  subtotalMinor: number;
  discountMinor: number;
  bonusCreditMinor: number;
  taxRateBps: number;
  taxLabel: string | null;
  taxMinor: number;
  gatewayFeeMinor: number;
  totalMinor: number;
  creditAmountMinor: number;
}

/**
 * Computes a promo benefit:
 * - `percent` / `fixed_minor`: reduces payable subtotal (discountMinor).
 * - `bonus_percent` / `bonus_fixed_minor`: adds extra credits (bonusCreditMinor; 100 = 2x credits).
 */
export function computePromoBenefit(
  subtotalMinor: number,
  discountType: TopupPromoDiscountType,
  discountValue: number,
): { discountMinor: number; bonusCreditMinor: number } {
  const safeSubtotal = Math.max(0, Math.round(subtotalMinor));
  const safeValue = Math.max(0, Math.round(discountValue));
  if (safeSubtotal === 0 || safeValue === 0) {
    return { discountMinor: 0, bonusCreditMinor: 0 };
  }
  if (discountType === "percent") {
    const pct = Math.min(100, safeValue);
    return {
      discountMinor: Math.min(safeSubtotal, Math.floor((safeSubtotal * pct) / 100)),
      bonusCreditMinor: 0,
    };
  }
  if (discountType === "fixed_minor") {
    return {
      discountMinor: Math.min(safeSubtotal, safeValue),
      bonusCreditMinor: 0,
    };
  }
  if (discountType === "bonus_percent") {
    const pct = Math.min(500, safeValue);
    return {
      discountMinor: 0,
      bonusCreditMinor: Math.floor((safeSubtotal * pct) / 100),
    };
  }
  return {
    discountMinor: 0,
    bonusCreditMinor: safeValue,
  };
}

/** Computes a promo discount in minor units capped at `subtotalMinor`. */
export function computePromoDiscount(
  subtotalMinor: number,
  discountType: "percent" | "fixed_minor",
  discountValue: number,
): number {
  return computePromoBenefit(subtotalMinor, discountType, discountValue).discountMinor;
}

/**
 * Computes tax-exclusive top-up totals with gross-up payment gateway fee pass-through.
 * Wallet receives `subtotalMinor + bonusCreditMinor`, and Certify receives 100% of `taxable + tax`.
 */
export function computeTopupBreakdown(
  currency: CurrencyCode,
  subtotalMinor: number,
  taxRateBps: number,
  discountMinor = 0,
  midtransMethod: MidtransPaymentMethod = "qris",
  bonusCreditMinor = 0,
): TopupBreakdown {
  const safeSubtotal = Math.max(0, Math.round(subtotalMinor));
  const safeDiscount = Math.min(safeSubtotal, Math.max(0, Math.round(discountMinor)));
  const safeBonus = Math.max(0, Math.round(bonusCreditMinor));
  const taxableMinor = safeSubtotal - safeDiscount;
  const safeBps = Math.max(0, Math.round(taxRateBps));
  const taxMinor = safeBps > 0 ? Math.round((taxableMinor * safeBps) / 10_000) : 0;
  const netBeforeFee = taxableMinor + taxMinor;
  const gatewayFeeMinor = computeGatewayFeeMinor(netBeforeFee, currency, midtransMethod);
  const taxPct = safeBps / 100;
  const taxLabel =
    safeBps <= 0 ? null : currency === "IDR" ? `PPN ${taxPct}%` : `Tax ${taxPct}%`;

  return {
    currency,
    subtotalMinor: safeSubtotal,
    discountMinor: safeDiscount,
    bonusCreditMinor: safeBonus,
    taxRateBps: safeBps,
    taxLabel,
    taxMinor,
    gatewayFeeMinor,
    totalMinor: netBeforeFee + gatewayFeeMinor,
    creditAmountMinor: safeSubtotal + safeBonus,
  };
}

/** Generates a compact unique order number: `TOP-YYYYMMDD-XXXXXXXX`. */
export function generateTopupOrderNo(now = new Date()): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  const rand = randomBytes(4).toString("hex").toUpperCase();
  return `TOP-${y}${m}${d}-${rand}`;
}
