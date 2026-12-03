import type { Route } from "next";
import type { LucideIcon } from "lucide-react";
import { FileBadge, Home, LayoutTemplate, Settings, Stamp, Users, UsersRound } from "lucide-react";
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

export const appNav: readonly AppNavItem[] = [
  { segment: "", label: "app.nav.overview", icon: Home },
  { segment: "penerbitan", label: "app.nav.batches", icon: Stamp },
  { segment: "sertifikat", label: "app.nav.certificates", icon: FileBadge },
  { segment: "template", label: "app.nav.templates", icon: LayoutTemplate },
  { segment: "penerima", label: "app.nav.recipients", icon: Users },
  { segment: "tim", label: "app.nav.team", icon: UsersRound },
  { segment: "pengaturan", label: "app.nav.settings", icon: Settings, roles: ["owner"] },
];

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
  return orgHref(toSlug, appNav.some((item) => item.segment === section) ? section : "");
}
