import "server-only";

import { cookies } from "next/headers";
import { cache } from "react";
import { DEFAULT_TIMEZONE, resolveTimeZone, TIMEZONE_COOKIE } from "./timezone";

/**
 * The visitor's detected IANA timezone from the `ecert-tz` cookie, falling back to `fallback`
 * (or `"UTC"`). Wrapped in React `cache()` so Server Components share one lookup per request.
 */
export const getUserTimeZone = cache(async (fallback = DEFAULT_TIMEZONE): Promise<string> => {
  const cookieStore = await cookies();
  return resolveTimeZone(cookieStore.get(TIMEZONE_COOKIE)?.value, fallback);
});
