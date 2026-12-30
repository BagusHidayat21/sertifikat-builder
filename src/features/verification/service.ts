import type { Language } from "@/contexts/language/config";
import { localeForLanguage } from "@/lib/i18n/format";
import { DEFAULT_TIMEZONE, resolveTimeZone } from "@/lib/i18n/timezone";

/**
 * Pure helpers for the public check page. No React, no Supabase: easy to test.
 */

/**
 * True when the certificate has an expiry date that is before today. The certificate stays valid
 * through its last day. Dates are calendar dates ("2026-08-13"), compared without time zones.
 */
export function isCertificateExpired(expiredDate: string | null | undefined, today = new Date()) {
  if (!expiredDate) return false;
  const last = expiredDate.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(last)) return false;
  const todayIso = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");
  return last < todayIso;
}

/** "13 Agustus 2026" / "13 August 2026". Unknown or empty values give null. */
export function formatCertificateDate(value: string | null | undefined, language: Language) {
  if (!value) return null;
  const date = new Date(value.length === 10 ? `${value}T00:00:00Z` : value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(localeForLanguage(language), {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/** Public address of a certificate's check page. Numbers may contain "/", kept as path parts. */
export function checkPath(certificateNo: string): `/verify/${string}` {
  return `/verify/${certificateNo.split("/").map(encodeURIComponent).join("/")}`;
}

/**
 * Canonical code used in public verification URLs and QR codes.
 * Prefers the globally-unique random `check_number` so certificates from different tenants that
 * share the same human `certificate_no` never collide.
 */
export function certificateVerifyCode(cert: {
  check_number?: string | null;
  certificate_no: string;
}): string {
  return cert.check_number?.trim() || cert.certificate_no;
}

/**
 * Certificate image addresses are full URLs (storage) or, in older rows, paths on this site
 * without the leading slash ("certificates/abc.png"). Returns something next/image accepts.
 * Pass `version` (typically `updated_at`) so overwritten Storage files bypass immutable browser
 * caches (`Cache-Control: max-age=31536000`).
 */
export function imageSrc(
  value: string | null | undefined,
  version?: string | number | Date | null,
): string | null {
  if (!value) return null;
  const base = /^https?:\/\//i.test(value) || value.startsWith("/") ? value : `/${value}`;
  if (!version || base.startsWith("data:")) return base;
  const ms =
    typeof version === "number"
      ? version
      : version instanceof Date
        ? version.getTime()
        : new Date(version).getTime();
  if (!Number.isFinite(ms)) return base;
  return `${base}${base.includes("?") ? "&" : "?"}v=${ms}`;
}

/** What the check page says about the validity period. */
export type CertificateValidity =
  { kind: "permanent" } | { kind: "valid"; until: string } | { kind: "expired"; since: string };

/** Validity of a certificate on `today`: no end date, still valid until a date, or expired. */
export function certificateValidity(
  expiredDate: string | null | undefined,
  today = new Date(),
): CertificateValidity {
  const end = expiredDate?.slice(0, 10);
  if (!end || !/^\d{4}-\d{2}-\d{2}$/.test(end)) return { kind: "permanent" };
  return isCertificateExpired(end, today)
    ? { kind: "expired", since: end }
    : { kind: "valid", until: end };
}

/**
 * When the page was checked, in the caller's timezone ("3 Dec 2026 14:05"), defaulting to
 * DEFAULT_TIMEZONE (UTC) when no timezone is supplied.
 */
export function formatCheckedAt(
  moment: Date,
  language: Language,
  timeZone = DEFAULT_TIMEZONE,
): string {
  return new Intl.DateTimeFormat(localeForLanguage(language), {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: resolveTimeZone(timeZone, DEFAULT_TIMEZONE),
  }).format(moment);
}
