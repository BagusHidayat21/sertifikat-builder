/**
 * Pure IANA timezone validation and browser detection helpers.
 * Safe for both client and server (no `next/headers` or React imports).
 */

export const TIMEZONE_COOKIE = "ecert-tz";
export const TIMEZONE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;
export const DEFAULT_TIMEZONE = "UTC";

/** True when `value` is a recognized IANA timezone identifier (e.g. "UTC", "Asia/Jakarta"). */
export function isValidTimeZone(value: string | null | undefined): value is string {
  if (typeof value !== "string" || value.length === 0 || value.length > 64) return false;
  try {
    new Intl.DateTimeFormat(undefined, { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/** Returns `value` when it is a valid IANA timezone, otherwise `fallback` (default "UTC"). */
export function resolveTimeZone(
  value: string | null | undefined,
  fallback: string = DEFAULT_TIMEZONE,
): string {
  if (isValidTimeZone(value)) return value;
  return isValidTimeZone(fallback) ? fallback : DEFAULT_TIMEZONE;
}

/** Reads the current browser's local IANA timezone, falling back to "UTC". */
export function getBrowserTimeZone(): string {
  try {
    const resolved = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return resolveTimeZone(resolved, DEFAULT_TIMEZONE);
  } catch {
    return DEFAULT_TIMEZONE;
  }
}
