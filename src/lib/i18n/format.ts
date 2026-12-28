/**
 * Locale-aware date, time, number, and multi-currency formatting helpers.
 * Pure functions only: usable from Server Components, Client Components, and unit tests.
 */
import { DEFAULT_TIMEZONE, getBrowserTimeZone, resolveTimeZone } from "./timezone";

export type AppLanguage = "id" | "en";

export const SUPPORTED_CURRENCIES = ["USD", "IDR", "EUR", "SGD", "GBP"] as const;
export type CurrencyCode = (typeof SUPPORTED_CURRENCIES)[number];

/** Decimal places per supported ISO-4217 currency (`IDR` stores whole Rupiah; others store cents). */
export const CURRENCY_MINOR_UNITS: Record<CurrencyCode, number> = {
  IDR: 0,
  USD: 2,
  EUR: 2,
  SGD: 2,
  GBP: 2,
};

/** Maps app language code to a BCP-47 Intl locale tag. */
export function localeForLanguage(language: AppLanguage): string {
  return language === "id" ? "id-ID" : "en-GB";
}

function toDate(value: Date | string): Date | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00Z` : value;
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export interface FormatDateOptions {
  language: AppLanguage;
  timeZone?: string;
  month?: "short" | "long" | "2-digit";
  weekday?: "long" | "short";
}

/** Formats a date cleanly in the visitor's locale and IANA timezone. */
export function formatDate(value: Date | string, opts: FormatDateOptions): string {
  const date = toDate(value);
  if (!date) return typeof value === "string" ? value : "";
  const timeZone = resolveTimeZone(opts.timeZone, DEFAULT_TIMEZONE);
  return new Intl.DateTimeFormat(localeForLanguage(opts.language), {
    weekday: opts.weekday,
    day: "numeric",
    month: opts.month ?? "short",
    year: "numeric",
    timeZone,
  }).format(date);
}

export interface FormatDateTimeOptions {
  language: AppLanguage;
  timeZone?: string;
  showTimeZoneName?: boolean;
}

/** Formats a timestamp with date + 24h time in the visitor's locale and IANA timezone. */
export function formatDateTime(value: Date | string, opts: FormatDateTimeOptions): string {
  const date = toDate(value);
  if (!date) return typeof value === "string" ? value : "";
  const timeZone = resolveTimeZone(opts.timeZone, DEFAULT_TIMEZONE);
  return new Intl.DateTimeFormat(localeForLanguage(opts.language), {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
    timeZoneName: opts.showTimeZoneName ? "short" : undefined,
  }).format(date);
}

/** Returns `YYYY-MM-DD` for `date` in `timeZone` (defaults to UTC). */
export function formatIsoDateInTimeZone(
  date: Date = new Date(),
  timeZone: string = DEFAULT_TIMEZONE,
): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: resolveTimeZone(timeZone, DEFAULT_TIMEZONE),
  }).format(date);
}

/** Returns today's `YYYY-MM-DD` in the visitor's browser timezone (falls back to UTC on server). */
export function todayInBrowserTimeZone(now: Date = new Date()): string {
  return formatIsoDateInTimeZone(now, getBrowserTimeZone());
}

/** Formats an integer or decimal according to the visitor's locale. */
export function formatNumber(value: number, language: AppLanguage): string {
  return new Intl.NumberFormat(localeForLanguage(language)).format(value);
}

/** Formats a minor-unit monetary amount (`bigint`-safe numbers) into a localized currency string. */
export function formatMoney(
  amountMinor: number,
  currency: CurrencyCode,
  language: AppLanguage,
): string {
  const minorUnits = CURRENCY_MINOR_UNITS[currency];
  const majorAmount = amountMinor / 10 ** minorUnits;
  return new Intl.NumberFormat(localeForLanguage(language), {
    style: "currency",
    currency,
    minimumFractionDigits: minorUnits,
    maximumFractionDigits: minorUnits,
  }).format(majorAmount);
}
