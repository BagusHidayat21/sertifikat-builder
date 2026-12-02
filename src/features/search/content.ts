import type { TranslationKey } from "@/contexts/language/config";

/** Ways to find a certificate, shown before the first search and when nothing matches. */
export const searchTips: { title: TranslationKey; text: TranslationKey }[] = [
  { title: "searchPage.tips.number.title", text: "searchPage.tips.number.text" },
  { title: "searchPage.tips.link.title", text: "searchPage.tips.link.text" },
  { title: "searchPage.tips.name.title", text: "searchPage.tips.name.text" },
];
