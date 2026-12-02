import type { LucideIcon } from "lucide-react";
import { Link2, UserRound } from "lucide-react";
import type { TranslationKey } from "@/contexts/language/config";

interface GuideItem {
  title: TranslationKey;
  text: TranslationKey;
}

/** Legend of the pins on the example certificate: 1 = number, 2 = QR code (same order). */
export const pinnedParts: GuideItem[] = [
  { title: "searchPage.guide.number.title", text: "searchPage.guide.number.text" },
  { title: "searchPage.guide.qr.title", text: "searchPage.guide.qr.text" },
];

/** Other ways in, shown under the legend. */
export const otherWays: (GuideItem & { icon: LucideIcon })[] = [
  { icon: Link2, title: "searchPage.guide.link.title", text: "searchPage.guide.link.text" },
  { icon: UserRound, title: "searchPage.guide.name.title", text: "searchPage.guide.name.text" },
];
