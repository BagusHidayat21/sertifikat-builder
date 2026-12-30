"use client";

import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  Coins,
  LayoutDashboard,
  LifeBuoy,
  Package,
  ScrollText,
  TicketPercent,
  type LucideIcon,
} from "lucide-react";
import { useLanguage } from "@/contexts/language";
import type { TranslationKey } from "@/contexts/language/translations/id";
import {
  canPlatform,
  type PlatformCapability,
  type PlatformRole,
} from "@/lib/auth/permissions";
import { cn } from "@/lib/utils";

interface AdminNavItem {
  href: Route;
  match: string;
  exact?: boolean;
  label: TranslationKey;
  icon: LucideIcon;
  capability?: PlatformCapability;
}

const ADMIN_NAV_ITEMS: readonly AdminNavItem[] = [
  {
    href: "/admin" as Route,
    match: "/admin",
    exact: true,
    label: "admin.nav.overview",
    icon: LayoutDashboard,
  },
  {
    href: "/admin/packages" as Route,
    match: "/admin/packages",
    label: "admin.nav.packages",
    icon: Package,
    capability: "manage_pricing",
  },
  {
    href: "/admin/pricing" as Route,
    match: "/admin/pricing",
    label: "admin.nav.pricing",
    icon: Coins,
    capability: "manage_pricing",
  },
  {
    href: "/admin/promos" as Route,
    match: "/admin/promos",
    label: "admin.nav.promos",
    icon: TicketPercent,
    capability: "manage_promos",
  },
  {
    href: "/admin/tenants" as Route,
    match: "/admin/tenants",
    label: "admin.nav.tenants",
    icon: Building2,
    capability: "view_all_tenants",
  },
  {
    href: "/admin/support" as Route,
    match: "/admin/support",
    label: "admin.nav.support",
    icon: LifeBuoy,
    capability: "manage_support",
  },
  {
    href: "/admin/audit-logs" as Route,
    match: "/admin/audit-logs",
    label: "admin.nav.auditLogs",
    icon: ScrollText,
    capability: "view_audit_logs",
  },
];

function isAdminNavActive(pathname: string, match: string, exact?: boolean): boolean {
  if (exact) return pathname === match;
  return pathname === match || pathname.startsWith(`${match}/`);
}

interface AdminNavLinksProps {
  platformRole: PlatformRole;
  onNavigate?: () => void;
}

/** Sidebar links for `/admin/**`, filtered by platform RBAC capability. */
export function AdminNavLinks({ platformRole, onNavigate }: AdminNavLinksProps) {
  const { t } = useLanguage();
  const pathname = usePathname();
  const visible = ADMIN_NAV_ITEMS.filter(
    (item) => !item.capability || canPlatform(platformRole, item.capability),
  );

  return (
    <div>
      <p id="admin-nav-heading" className="mb-1.5 px-3 text-xs font-medium text-ink-soft">
        {t("admin.nav.console")}
      </p>
      <ul className="space-y-0.5" aria-labelledby="admin-nav-heading">
        {visible.map(({ href, match, exact, label, icon: Icon }) => {
          const active = isAdminNavActive(pathname, match, exact);
          return (
            <li key={match}>
              <Link
                href={href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-9 items-center gap-3 rounded-lg px-3 text-sm transition-colors duration-150",
                  "before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-r-full before:transition-colors",
                  active
                    ? "bg-brand/10 font-semibold text-ink before:bg-brand"
                    : "font-medium text-ink-soft before:bg-transparent hover:bg-surface hover:text-ink",
                )}
              >
                <Icon
                  className={cn(
                    "size-[1.125rem] shrink-0",
                    active ? "text-brand-strong" : "text-ink-soft/80",
                  )}
                  aria-hidden="true"
                />
                {t(label)}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
