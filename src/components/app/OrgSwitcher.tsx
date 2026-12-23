"use client";

import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Check, ChevronsUpDown, Plus } from "lucide-react";
import { useLanguage } from "@/contexts/language";
import type { OrgRole } from "@/lib/auth/session-types";
import { Menu, MenuContent, MenuItem, MenuLabel, MenuSeparator, MenuTrigger } from "./Menu";
import { OrgMark } from "./OrgMark";
import { UserAvatar } from "./UserAvatar";
import { orgHref, switchOrgHref } from "./nav";

export interface OrgSwitcherItem {
  slug: string;
  name: string;
  role: OrgRole;
  logoUrl: string | null;
}

export interface PersonalSwitcherInfo {
  name: string;
  email: string;
  avatarUrl: string | null;
}

interface OrgSwitcherProps {
  organizations: OrgSwitcherItem[];
  /** Current organization slug, or `null` when inside the personal workspace. */
  currentSlug: string | null;
  /** The signed-in user's personal workspace info (enables 1-click Personal <-> Org switching). */
  personal: PersonalSwitcherInfo;
  /** The viewer may create organizations (global role owner). */
  canCreate: boolean;
  /** Render menu in a portal (default true). Set false inside a modal Sheet. */
  portal?: boolean;
  /** Called after selecting a link in the switcher (e.g. to close a mobile drawer). */
  onNavigate?: () => void;
}

/**
 * GitHub/Vercel-style workspace switcher: switch seamlessly between the user's Personal workspace
 * (`/dashboard?semua=1`) and any organization they belong to (`/org/[slug]`).
 */
export function OrgSwitcher({
  organizations,
  currentSlug,
  personal,
  canCreate,
  portal = true,
  onNavigate,
}: OrgSwitcherProps) {
  const { t } = useLanguage();
  const pathname = usePathname();
  const currentOrg = currentSlug
    ? (organizations.find((org) => org.slug === currentSlug) ?? null)
    : null;
  const isPersonal = currentOrg === null;

  return (
    <Menu modal={portal}>
      <MenuTrigger
        aria-label={t("app.org.switch")}
        className="group flex w-full items-center gap-3 rounded-xl border border-line bg-paper p-2 text-left transition-colors hover:border-ink/20 hover:bg-surface/60 data-[state=open]:border-brand/60 data-[state=open]:bg-surface/60"
      >
        {currentOrg ? (
          <OrgMark name={currentOrg.name} logoUrl={currentOrg.logoUrl} />
        ) : (
          <UserAvatar name={personal.name} avatarUrl={personal.avatarUrl} />
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold leading-tight text-ink">
            {currentOrg ? currentOrg.name : personal.name}
          </span>
          <span className="mt-0.5 block truncate text-xs text-ink-soft">
            {currentOrg ? t(`app.role.${currentOrg.role}`) : t("app.personal.badge")}
          </span>
        </span>
        <ChevronsUpDown
          className="size-4 shrink-0 text-ink-soft transition-colors group-hover:text-ink"
          aria-hidden="true"
        />
      </MenuTrigger>
      <MenuContent
        align="start"
        portal={portal}
        className="w-[max(var(--radix-dropdown-menu-trigger-width),16rem)]"
      >
        <MenuLabel>{t("app.personal.badge")}</MenuLabel>
        <MenuItem asChild>
          <Link href={"/dashboard?semua=1" as Route} onClick={onNavigate}>
            <UserAvatar name={personal.name} avatarUrl={personal.avatarUrl} size="sm" />
            <span className="min-w-0 flex-1">
              <span className="block truncate">{personal.name}</span>
              <span className="block truncate text-xs text-ink-soft">{personal.email}</span>
            </span>
            {isPersonal && (
              <Check className="text-brand-strong" aria-label={t("app.org.current")} />
            )}
          </Link>
        </MenuItem>

        {organizations.length > 0 && (
          <>
            <MenuSeparator />
            <MenuLabel>{t("app.org.yours")}</MenuLabel>
            {organizations.map((org) => {
              const targetHref = currentOrg
                ? switchOrgHref(pathname, currentOrg.slug, org.slug)
                : orgHref(org.slug);
              return (
                <MenuItem key={org.slug} asChild>
                  <Link href={targetHref} onClick={onNavigate}>
                    <OrgMark name={org.name} logoUrl={org.logoUrl} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{org.name}</span>
                      <span className="block text-xs text-ink-soft">
                        {t(`app.role.${org.role}`)}
                      </span>
                    </span>
                    {org.slug === currentOrg?.slug && (
                      <Check className="text-brand-strong" aria-label={t("app.org.current")} />
                    )}
                  </Link>
                </MenuItem>
              );
            })}
          </>
        )}

        {canCreate && (
          <>
            <MenuSeparator />
            <MenuItem asChild>
              <Link href="/dashboard/new" onClick={onNavigate}>
                <Plus className="text-ink-soft" aria-hidden="true" />
                {t("app.org.create")}
              </Link>
            </MenuItem>
          </>
        )}
      </MenuContent>
    </Menu>
  );
}
