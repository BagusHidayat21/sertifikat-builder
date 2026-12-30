import { formatMoney, type AppLanguage, type CurrencyCode } from "@/lib/i18n/format";
import {
  MINOR_PER_CREDIT,
  formatCredits,
  minorToCredits,
  normalizeCurrency,
} from "@/lib/billing/credits";
import type { LedgerEntryType } from "./types";

export { MINOR_PER_CREDIT, formatCredits, minorToCredits, normalizeCurrency };

/** Whole certificates that can be issued with `balanceMinor` at `unitPriceMinor`. */
export function certificateCapacity(balanceMinor: number, unitPriceMinor: number): number {
  if (!Number.isFinite(balanceMinor) || balanceMinor <= 0) return 0;
  if (!Number.isFinite(unitPriceMinor) || unitPriceMinor <= 0) return 0;
  return Math.floor(balanceMinor / unitPriceMinor);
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
