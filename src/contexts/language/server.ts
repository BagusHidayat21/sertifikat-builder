import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { LANGUAGE_COOKIE, createTranslator, resolveLanguage } from "./config";

/**
 * The visitor's language, read from the `ecert-language` cookie (Indonesian when unset).
 * Reading a cookie makes the route render per request; that is intended for translated pages.
 */
export const getLanguage = cache(async () => {
  const cookieStore = await cookies();
  return resolveLanguage(cookieStore.get(LANGUAGE_COOKIE)?.value);
});

/** `t()` for Server Components and `generateMetadata`: `const t = await getT(); t("landing.hero.title")`. */
export const getT = cache(async () => createTranslator(await getLanguage()));
