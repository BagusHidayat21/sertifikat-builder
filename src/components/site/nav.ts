import type { Route } from "next";
import type { TranslationKey } from "@/contexts/language/config";

export interface NavItem {
  href: Route;
  label: TranslationKey;
}

/** Links in the site header (desktop and mobile menu). Add a page here to show it in the menu. */
export const headerNav: NavItem[] = [
  { href: "/#cara-kerja", label: "site.nav.howItWorks" },
  { href: "/search", label: "site.nav.verify" },
  { href: "/faq", label: "site.nav.faq" },
  { href: "/about", label: "site.nav.about" },
];

export interface FooterGroup {
  title: TranslationKey;
  links: NavItem[];
}

/** Link columns in the site footer. */
export const footerNav: FooterGroup[] = [
  {
    title: "site.footer.product",
    links: [
      { href: "/#cara-kerja", label: "site.nav.howItWorks" },
      { href: "/#fitur", label: "site.footer.features" },
      { href: "/faq", label: "site.nav.faq" },
    ],
  },
  {
    title: "site.footer.recipients",
    links: [
      { href: "/search", label: "site.nav.verify" },
      { href: "/categories", label: "site.footer.categories" },
    ],
  },
  {
    title: "site.footer.about",
    links: [{ href: "/about", label: "site.nav.about" }],
  },
];
