/**
 * Language settings shared by the server (`./server.ts`) and the browser (`./index.tsx`).
 * No React and no Next.js imports here, so both sides (and unit tests) can use it.
 */
import { en } from "./translations/en";
import { id, type TranslationKey } from "./translations/id";

export type { TranslationKey };

export const LANGUAGES = ["id", "en"] as const;
export type Language = (typeof LANGUAGES)[number];

/** Certify targets international organizations by default, with multi-language support. */
export const DEFAULT_LANGUAGE: Language = "en";

/** Cookie (and localStorage key) that remembers the visitor's choice. */
export const LANGUAGE_COOKIE = "ecert-language";

/** One year, in seconds. */
export const LANGUAGE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

const dictionaries: Record<Language, Record<TranslationKey, string>> = { id, en };

export function isLanguage(value: unknown): value is Language {
  return typeof value === "string" && (LANGUAGES as readonly string[]).includes(value);
}

/** Turns a stored value (cookie, localStorage) into a supported language. */
export function resolveLanguage(value: string | null | undefined): Language {
  return isLanguage(value) ? value : DEFAULT_LANGUAGE;
}

/** Detects the best supported language from an HTTP `Accept-Language` header, falling back to English. */
export function detectLanguageFromHeader(acceptLanguage: string | null | undefined): Language {
  if (!acceptLanguage) return DEFAULT_LANGUAGE;
  for (const part of acceptLanguage.split(",")) {
    const tag = part.split(";")[0]?.trim().toLowerCase();
    if (!tag) continue;
    const primary = tag.split("-")[0];
    if (isLanguage(primary)) return primary;
  }
  return DEFAULT_LANGUAGE;
}

/** Values for `{placeholder}` tokens in a translation, e.g. `t("x", { count: 3 })`. */
export type TranslationValues = Record<string, string | number>;

export type Translate = (key: TranslationKey, values?: TranslationValues) => string;

export function getDictionary(language: Language): Record<TranslationKey, string> {
  return dictionaries[language] ?? dictionaries[DEFAULT_LANGUAGE];
}

/**
 * Builds `t()` for one language. Unknown placeholders are left as they are, so a missing value
 * shows up as `{name}` on screen instead of silently disappearing.
 */
export function createTranslator(language: Language): Translate {
  return (key, values) => {
    const dictionary = getDictionary(language);
    const text = dictionary[key] ?? dictionaries[DEFAULT_LANGUAGE][key] ?? key;
    if (!values) return text;
    return text.replace(/\{(\w+)\}/g, (token, name: string) =>
      name in values ? String(values[name]) : token,
    );
  };
}
