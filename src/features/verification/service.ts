import type { Language } from "@/contexts/language/config";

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
  return new Intl.DateTimeFormat(language === "id" ? "id-ID" : "en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/** Public address of a certificate's check page. Numbers may contain "/", kept as path parts. */
export function checkPath(certificateNo: string): `/cek/${string}` {
  return `/cek/${certificateNo.split("/").map(encodeURIComponent).join("/")}`;
}

/**
 * Certificate image addresses are full URLs (storage) or, in older rows, paths on this site
 * without the leading slash ("certificates/abc.png"). Returns something next/image accepts.
 */
export function imageSrc(value: string | null | undefined): string | null {
  if (!value) return null;
  if (/^https?:\/\//i.test(value) || value.startsWith("/")) return value;
  return `/${value}`;
}
