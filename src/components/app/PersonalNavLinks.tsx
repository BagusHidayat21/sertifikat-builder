"use client";

import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Award, Home, UserRound, type LucideIcon } from "lucide-react";
import { useLanguage } from "@/contexts/language";
import type { TranslationKey } from "@/contexts/language/translations/id";
import { cn } from "@/lib/utils";

interface PersonalNavItem {
  href: Route;
  match: string;
  label: TranslationKey;
  icon: LucideIcon;
}

interface PersonalNavGroup {
  label?: TranslationKey;
  items: readonly PersonalNavItem[];
}

const personalNavGroups: readonly PersonalNavGroup[] = [
  {
    label: "app.nav.group.main",
    items: [
      {
        href: "/dashboard?semua=1" as Route,
        match: "/dashboard",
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
  {
    label: "app.personal.group.account",
    items: [{ href: "/account", match: "/account", label: "app.account.title", icon: UserRound }],
  },
];

function isPersonalNavActive(pathname: string, match: string): boolean {
  return pathname === match || pathname.startsWith(`${match}/`);
}

interface PersonalNavLinksProps {
  onNavigate?: () => void;
}

/** Sidebar navigation for personal accounts (outside an organization), matching AppNavLinks. */
export function PersonalNavLinks({ onNavigate }: PersonalNavLinksProps) {
  const { t } = useLanguage();
  const pathname = usePathname();

  return (
    <div className="space-y-5">
      {personalNavGroups.map((group, index) => {
        const headingId = group.label ? `personal-nav-group-${index}` : undefined;
        return (
          <div key={group.label ?? "main"}>
            {group.label && (
              <p id={headingId} className="mb-1.5 px-3 text-xs font-medium text-ink-soft">
                {t(group.label)}
              </p>
            )}
            <ul className="space-y-0.5" aria-labelledby={headingId}>
              {group.items.map(({ href, match, label, icon: Icon }) => {
                const active = isPersonalNavActive(pathname, match);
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
