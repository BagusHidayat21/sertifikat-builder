"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { getBrowserTimeZone, TIMEZONE_COOKIE, TIMEZONE_COOKIE_MAX_AGE } from "@/lib/i18n/timezone";

function readTimeZoneCookie(): string | null {
  const part = document.cookie.split("; ").find((entry) => entry.startsWith(`${TIMEZONE_COOKIE}=`));
  if (!part) return null;
  try {
    return decodeURIComponent(part.slice(TIMEZONE_COOKIE.length + 1));
  } catch {
    return null;
  }
}

/**
 * Syncs the visitor's local IANA timezone (`Intl.DateTimeFormat().resolvedOptions().timeZone`)
 * into the `ecert-tz` cookie so Server Components render timestamps in the user's city/timezone.
 */
export function TimezoneSync() {
  const router = useRouter();

  useEffect(() => {
    const detected = getBrowserTimeZone();
    const existing = readTimeZoneCookie();
    if (existing === detected) return;
    document.cookie = `${TIMEZONE_COOKIE}=${encodeURIComponent(detected)}; path=/; max-age=${TIMEZONE_COOKIE_MAX_AGE}; samesite=lax`;
    router.refresh();
  }, [router]);

  return null;
}
