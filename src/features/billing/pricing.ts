import {
  formatMoney,
  SUPPORTED_CURRENCIES,
  type AppLanguage,
  type CurrencyCode,
} from "@/lib/i18n/format";
import type { LedgerEntryType } from "./types";

/** Normalizes any string currency into a supported ISO-4217 currency code (defaults to USD). */
export function normalizeCurrency(raw: string | null | undefined): CurrencyCode {
  const upper = (raw ?? "").trim().toUpperCase();
  return (SUPPORTED_CURRENCIES as readonly string[]).includes(upper)
    ? (upper as CurrencyCode)
    : "USD";
}

/** Whole certificates that can be issued with `balanceMinor` at `unitPriceMinor`. */
export function certificateCapacity(balanceMinor: number, unitPriceMinor: number): number {
  if (!Number.isFinite(balanceMinor) || balanceMinor <= 0) return 0;
  if (!Number.isFinite(unitPriceMinor) || unitPriceMinor <= 0) return 0;
  return Math.floor(balanceMinor / unitPriceMinor);
}

/** Minor currency units that equal 1 credit (`1 kredit = Rp1.000`, 1 cert = 2 credits). */
export const MINOR_PER_CREDIT: Record<CurrencyCode, number> = {
  IDR: 1000,
  USD: 25,
  EUR: 22.5,
  SGD: 32.5,
  GBP: 20,
};

/** Converts minor currency units into credit units (`20000` IDR → `20` credits). */
export function minorToCredits(amountMinor: number, currency: CurrencyCode): number {
  if (!Number.isFinite(amountMinor) || amountMinor === 0) return 0;
  const divisor = MINOR_PER_CREDIT[currency] ?? MINOR_PER_CREDIT.USD;
  return amountMinor / divisor;
}

/** Formats a credit amount with localized unit (`20 kredit`, `1 credit`, `20 credits`). */
export function formatCredits(
  amountMinor: number,
  currency: CurrencyCode,
  language: AppLanguage,
): string {
  const credits = minorToCredits(amountMinor, currency);
  const absFormatted = new Intl.NumberFormat(language === "id" ? "id-ID" : "en-US", {
    maximumFractionDigits: 2,
  }).format(Math.abs(credits));
  const unit = language === "id" ? "kredit" : Math.abs(credits) === 1 ? "credit" : "credits";
  return credits < 0 ? `-${absFormatted} ${unit}` : `${absFormatted} ${unit}`;
}

/** Formats a signed credit delta (`+20 kredit`, `-2 kredit`, `0 kredit`). */
export function formatSignedCredits(
  amountMinor: number,
  currency: CurrencyCode,
  language: AppLanguage,
): string {
  if (amountMinor === 0) return formatCredits(0, currency, language);
  const absFormatted = formatCredits(Math.abs(amountMinor), currency, language);
  return amountMinor > 0 ? `+${absFormatted}` : `-${absFormatted}`;
}

/** Formats a signed ledger delta (`+Rp20.000`, `-Rp2.000`, `Rp0`). */
export function formatSignedMinor(
  amountMinor: number,
  currency: CurrencyCode,
  language: AppLanguage,
): string {
  if (amountMinor === 0) return formatMoney(0, currency, language);
  const absFormatted = formatMoney(Math.abs(amountMinor), currency, language);
  return amountMinor > 0 ? `+${absFormatted}` : `-${absFormatted}`;
}

/** Whether a ledger entry adds credits (`positive`) or deducts (`negative`). */
export function ledgerDirection(
  entryType: LedgerEntryType,
  amountMinor: number,
): "credit" | "debit" | "zero" {
  if (amountMinor === 0) return "zero";
  if (amountMinor > 0) return "credit";
  return entryType === "refund" || entryType === "topup" || entryType === "welcome_bonus"
    ? "credit"
    : "debit";
}

/** Supported currency options for organization creation with localized labels. */
export const CURRENCY_OPTIONS: ReadonlyArray<{
  code: CurrencyCode;
  regionLabelKey: string;
  unitPriceMinor: number;
}> = [
  { code: "IDR", regionLabelKey: "app.billing.currency.IDR", unitPriceMinor: 2000 },
  { code: "USD", regionLabelKey: "app.billing.currency.USD", unitPriceMinor: 50 },
  { code: "EUR", regionLabelKey: "app.billing.currency.EUR", unitPriceMinor: 45 },
  { code: "SGD", regionLabelKey: "app.billing.currency.SGD", unitPriceMinor: 65 },
  { code: "GBP", regionLabelKey: "app.billing.currency.GBP", unitPriceMinor: 40 },
];
