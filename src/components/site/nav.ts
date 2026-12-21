import type { Route } from "next";
import type { TranslationKey } from "@/contexts/language/config";

export interface NavItem {
  href: Route;
  label: TranslationKey;
  /** Other paths where this item counts as the current page, e.g. /cek for "Check a certificate". */
  alsoActiveOn?: string[];
}

/** Links in the site header (desktop and mobile menu). Add a page here to show it in the menu. */
export const headerNav: NavItem[] = [
  { href: "/#cara-kerja", label: "site.nav.howItWorks" },
  { href: "/search", label: "site.nav.verify", alsoActiveOn: ["/verify"] },
  { href: "/faq", label: "site.nav.faq" },
  { href: "/about", label: "site.nav.about" },
];

/**
 * True when `item` is the page being shown, for aria-current. Links to a section of a page
 * ("/#cara-kerja") are never current: they point into a page, not at it.
 */
export function isNavItemActive(item: NavItem, pathname: string): boolean {
  if (item.href.includes("#")) return false;
  const paths = [item.href, ...(item.alsoActiveOn ?? [])];
  return paths.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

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
      { href: "/faq#penerima", label: "site.footer.recipientFaq" },
    ],
  },
  {
    title: "site.footer.about",
    links: [{ href: "/about", label: "site.nav.about" }],
  },
];
