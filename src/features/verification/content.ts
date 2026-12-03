import type { TranslationKey } from "@/contexts/language/config";

/** Why a certificate number may not be found, shown on the /cek 404 page. */
export const notFoundReasons: { title: TranslationKey; text: TranslationKey }[] = [
  { title: "checkPage.notFound.typo.title", text: "checkPage.notFound.typo.text" },
  { title: "checkPage.notFound.private.title", text: "checkPage.notFound.private.text" },
  { title: "checkPage.notFound.removed.title", text: "checkPage.notFound.removed.text" },
];
