"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Check, ChevronsUpDown, LayoutGrid, Plus } from "lucide-react";
import { useLanguage } from "@/contexts/language";
import type { OrgRole } from "@/lib/auth/session-types";
import { Menu, MenuContent, MenuItem, MenuLabel, MenuSeparator, MenuTrigger } from "./Menu";
import { OrgMark } from "./OrgMark";
import { switchOrgHref } from "./nav";

interface OrgSwitcherProps {
  organizations: { slug: string; name: string; role: OrgRole; logoUrl: string | null }[];
  currentSlug: string;
  /** The viewer may create organizations (global role owner). */
  canCreate: boolean;
}

/** The organization being worked in, and a menu to move to another one (same section). */
export function OrgSwitcher({ organizations, currentSlug, canCreate }: OrgSwitcherProps) {
  const { t } = useLanguage();
  const pathname = usePathname();
  const current = organizations.find((org) => org.slug === currentSlug);
  if (!current) return null;

  return (
    <Menu>
      <MenuTrigger
        aria-label={t("app.org.switch")}
        className="group flex w-full items-center gap-3 rounded-xl border border-line bg-paper p-2 text-left transition-colors hover:border-ink/20 hover:bg-surface/60 data-[state=open]:border-brand/60 data-[state=open]:bg-surface/60"
      >
        <OrgMark name={current.name} logoUrl={current.logoUrl} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold leading-tight text-ink">
            {current.name}
          </span>
          <span className="mt-0.5 block text-xs text-ink-soft">
            {t(`app.role.${current.role}`)}
          </span>
        </span>
        <ChevronsUpDown
          className="size-4 shrink-0 text-ink-soft transition-colors group-hover:text-ink"
          aria-hidden="true"
        />
      </MenuTrigger>
      <MenuContent
        align="start"
        className="w-[max(var(--radix-dropdown-menu-trigger-width),16rem)]"
      >
        <MenuLabel>{t("app.org.yours")}</MenuLabel>
        {organizations.map((org) => (
          <MenuItem key={org.slug} asChild>
            <Link href={switchOrgHref(pathname, currentSlug, org.slug)}>
              <OrgMark name={org.name} logoUrl={org.logoUrl} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate">{org.name}</span>
                <span className="block text-xs text-ink-soft">{t(`app.role.${org.role}`)}</span>
              </span>
              {org.slug === currentSlug && (
                <Check className="text-brand-strong" aria-label={t("app.org.current")} />
              )}
            </Link>
          </MenuItem>
        ))}
        <MenuSeparator />
        <MenuItem asChild>
          <Link href="/dashboard?semua=1">
            <LayoutGrid className="text-ink-soft" aria-hidden="true" />
            {t("app.org.all")}
          </Link>
        </MenuItem>
        {canCreate && (
          <MenuItem asChild>
            <Link href="/dashboard/baru">
              <Plus className="text-ink-soft" aria-hidden="true" />
              {t("app.org.create")}
            </Link>
          </MenuItem>
        )}
      </MenuContent>
    </Menu>
  );
}
