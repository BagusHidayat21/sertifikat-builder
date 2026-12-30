import type { Route } from "next";
import type { LucideIcon } from "lucide-react";
import {
  FileBadge,
  Home,
  LayoutTemplate,
  LifeBuoy,
  Settings,
  Stamp,
  UserRound,
  Users,
  UsersRound,
  Wallet,
} from "lucide-react";
import type { TranslationKey } from "@/contexts/language/translations/id";
import type { OrgRole } from "@/lib/auth/session-types";

/**
 * The sidebar of an organization (/org/[org]/...). `segment` is the path after the slug; `roles`
 * hides an item from members who cannot use it (the page itself checks again on the server).
 */
export interface AppNavItem {
  segment: string;
  label: TranslationKey;
  icon: LucideIcon;
  roles?: readonly OrgRole[];
}

/** A titled block of the sidebar; the first block has no title. */
export interface AppNavGroup {
  label?: TranslationKey;
  items: readonly AppNavItem[];
}

export const appNavGroups: readonly AppNavGroup[] = [
  {
    label: "app.nav.group.main",
    items: [
      { segment: "", label: "app.nav.overview", icon: Home },
      { segment: "issuance", label: "app.nav.batches", icon: Stamp },
      { segment: "certificates", label: "app.nav.certificates", icon: FileBadge },
    ],
  },
  {
    label: "app.nav.group.library",
    items: [
      { segment: "templates", label: "app.nav.templates", icon: LayoutTemplate },
      { segment: "recipients", label: "app.nav.recipients", icon: Users },
    ],
  },
  {
    label: "app.nav.group.organization",
    items: [
      { segment: "team", label: "app.nav.team", icon: UsersRound },
      { segment: "billing", label: "app.nav.billing", icon: Wallet },
      { segment: "settings", label: "app.nav.settings", icon: Settings, roles: ["owner"] },
    ],
  },
  {
    label: "app.nav.group.help",
    items: [{ segment: "help", label: "app.nav.help", icon: LifeBuoy }],
  },
];

export const appNav: readonly AppNavItem[] = appNavGroups.flatMap((group) => group.items);

/**
 * The viewer's own account, shown inside the organization's frame so the sidebar stays. It is not
 * in the sidebar list: the account card at the sidebar's foot leads to it.
 */
export const accountNavItem: AppNavItem = {
  segment: "account",
  label: "app.account.title",
  icon: UserRound,
};

/** The section `pathname` is in, for the breadcrumb (the overview when none matches). */
export function currentAppNavItem(pathname: string, slug: string): AppNavItem {
  return (
    [...appNav, accountNavItem].find(
      (item) => item.segment && isAppNavActive(pathname, slug, item.segment),
    ) ?? appNav[0]
  );
}

/** "/org/<slug>" or "/org/<slug>/<segment>". */
export function orgHref(slug: string, segment = ""): Route {
  // The slug comes from the database (format checked there) and segments from appNav.
  return (segment ? `/org/${slug}/${segment}` : `/org/${slug}`) as Route;
}

/** The overview is active only on itself; a section also on its sub-pages. */
export function isAppNavActive(pathname: string, slug: string, segment: string): boolean {
  const href = orgHref(slug, segment);
  if (!segment) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * The same section in another organization: /org/a/template/123 → /org/b/template. Ids of records
 * are dropped, because they belong to the first organization.
 */
export function switchOrgHref(pathname: string, fromSlug: string, toSlug: string): Route {
  const prefix = `/org/${fromSlug}`;
  if (!pathname.startsWith(prefix)) return orgHref(toSlug);
  const section = pathname.slice(prefix.length).split("/").filter(Boolean)[0] ?? "";
  const known = [...appNav, accountNavItem].some((item) => item.segment === section);
  return orgHref(toSlug, known ? section : "");
}
