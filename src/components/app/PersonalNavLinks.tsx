"use client";

import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Award, Building2, Home, LifeBuoy, UserRound, type LucideIcon } from "lucide-react";
import { useLanguage } from "@/contexts/language";
import type { TranslationKey } from "@/contexts/language/translations/id";
import { cn } from "@/lib/utils";

interface PersonalNavItem {
  href: Route;
  match: string;
  exact?: boolean;
  label: TranslationKey;
  icon: LucideIcon;
}

interface PersonalNavGroup {
  label?: TranslationKey;
  items: readonly PersonalNavItem[];
}

function buildPersonalNavGroups(canCreate: boolean): readonly PersonalNavGroup[] {
  return [
    {
      label: "app.nav.group.main",
      items: [
        {
          href: "/dashboard?semua=1" as Route,
          match: "/dashboard",
          exact: true,
          label: "app.personal.home",
          icon: Home,
        },
        {
          href: "/my-certificates",
          match: "/my-certificates",
          label: "app.personal.myCerts",
          icon: Award,
        },
      ],
    },
    ...(canCreate
      ? [
          {
            label: "app.nav.group.organization" as TranslationKey,
            items: [
              {
                href: "/dashboard/new" as Route,
                match: "/dashboard/new",
                label: "app.org.create" as TranslationKey,
                icon: Building2,
              },
            ],
          },
        ]
      : []),
    {
      label: "app.personal.group.account",
      items: [{ href: "/account", match: "/account", label: "app.account.title", icon: UserRound }],
    },
    {
      label: "app.nav.group.help",
      items: [{ href: "/help", match: "/help", label: "app.nav.help", icon: LifeBuoy }],
    },
  ];
}

function isPersonalNavActive(pathname: string, match: string, exact?: boolean): boolean {
  if (exact) return pathname === match;
  return pathname === match || pathname.startsWith(`${match}/`);
}

interface PersonalNavLinksProps {
  canCreate?: boolean;
  onNavigate?: () => void;
}

/** Sidebar navigation for personal accounts (outside an organization), matching AppNavLinks. */
export function PersonalNavLinks({ canCreate = false, onNavigate }: PersonalNavLinksProps) {
  const { t } = useLanguage();
  const pathname = usePathname();
  const groups = buildPersonalNavGroups(canCreate);

  return (
    <div className="space-y-5">
      {groups.map((group, index) => {
        const headingId = group.label ? `personal-nav-group-${index}` : undefined;
        return (
          <div key={group.label ?? "main"}>
            {group.label && (
              <p id={headingId} className="mb-1.5 px-3 text-xs font-medium text-ink-soft">
                {t(group.label)}
              </p>
            )}
            <ul className="space-y-0.5" aria-labelledby={headingId}>
              {group.items.map(({ href, match, exact, label, icon: Icon }) => {
                const active = isPersonalNavActive(pathname, match, exact);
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
      })}
    </div>
  );
}
