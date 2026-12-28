/**
 * Pure isomorphic currency-normalization and credit-unit formatting helpers.
 * Safe for both Client Components and server modules (no Node-only imports).
 */
import {
  SUPPORTED_CURRENCIES,
  type AppLanguage,
  type CurrencyCode,
} from "@/lib/i18n/format";

/** Minor currency units that equal 1 credit (`1 kredit = Rp1.000`, 1 cert = 2 credits). */
export const MINOR_PER_CREDIT: Record<CurrencyCode, number> = {
  IDR: 1000,
  USD: 25,
  EUR: 22.5,
  SGD: 32.5,
  GBP: 20,
};

/** Normalizes any string currency into a supported ISO-4217 currency code (defaults to USD). */
export function normalizeCurrency(raw: string | null | undefined): CurrencyCode {
  const upper = (raw ?? "").trim().toUpperCase();
  return (SUPPORTED_CURRENCIES as readonly string[]).includes(upper)
    ? (upper as CurrencyCode)
    : "USD";
}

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
