import "server-only";

import { cache } from "react";
import { cookies, headers } from "next/headers";
import { LANGUAGE_COOKIE, createTranslator, detectLanguageFromHeader, isLanguage } from "./config";

/**
 * The visitor's language, read from the `ecert-language` cookie, or auto-detected from the
 * `Accept-Language` request header (defaulting to English).
 */
export const getLanguage = cache(async () => {
  const cookieStore = await cookies();
  const saved = cookieStore.get(LANGUAGE_COOKIE)?.value;
  if (isLanguage(saved)) return saved;
  const headerStore = await headers();
  return detectLanguageFromHeader(headerStore.get("accept-language"));
});

/** `t()` for Server Components and `generateMetadata`: `const t = await getT(); t("landing.hero.title")`. */
export const getT = cache(async () => createTranslator(await getLanguage()));
