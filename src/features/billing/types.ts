import type { CurrencyCode } from "@/lib/i18n/format";

export type BillingActionCode = "issue_certificate" | "renew_retention_10y" | "esign_document";

export type LedgerEntryType =
  | "topup"
  | "welcome_bonus"
  | "issue_debit"
  | "renewal_debit"
  | "esign_debit"
  | "refund"
  | "promo_bonus"
  | "manual_adjustment";

export interface TenantWallet {
  tenantId: string;
  currency: CurrencyCode;
  balanceMinor: number;
  reservedMinor: number;
  lowBalanceThresholdMinor: number | null;
  currencyLockedAt: string | null;
  billingExempt: boolean;
  updatedAt: string;
}

export interface PricingCatalogEntry {
  actionCode: BillingActionCode;
  currency: CurrencyCode;
  unitPriceMinor: number;
}

export interface CreditLedgerEntry {
  id: string;
  tenantId: string;
  entryType: LedgerEntryType;
  amountMinor: number;
  balanceAfterMinor: number;
  currency: CurrencyCode;
  unitPriceMinor: number | null;
  discountMinor: number;
  referenceType: string | null;
  referenceId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export type PromoErrorCode =
  "invalid" | "not_applicable" | "expired" | "exhausted" | "currency_mismatch";

export interface TopupPackage {
  id: string;
  currency: CurrencyCode;
  name: string;
  description: string | null;
  priceMinor: number;
  creditAmountMinor: number;
  bonusCreditMinor: number;
  sortOrder: number;
  isFeatured: boolean;
  isActive: boolean;
}

export interface IssueQuote {
  currency: CurrencyCode;
  billingExempt: boolean;
  unitPriceMinor: number;
  discountPerUnit: number;
  finalUnitPriceMinor: number;
  totalCostMinor: number;
  balanceMinor: number;
  sufficient: boolean;
  shortfallMinor: number;
  promoValid: boolean;
  promoError: PromoErrorCode | null;
  canClaimWelcome: boolean;
}
