"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLanguage } from "@/contexts/language";
import type { OrgRole } from "@/lib/auth/session-types";
import { cn } from "@/lib/utils";
import { appNavGroups, isAppNavActive, orgHref } from "./nav";

interface AppNavLinksProps {
  slug: string;
  role: OrgRole;
  /** Called after a link is followed, e.g. to close the phone menu. */
  onNavigate?: () => void;
}

/**
 * The sections of an organization in titled blocks. The current one is marked with
 * aria-current="page": a tinted row with a blue bar on its left edge.
 */
export function AppNavLinks({ slug, role, onNavigate }: AppNavLinksProps) {
  const { t } = useLanguage();
  const pathname = usePathname();

  return (
    <div className="space-y-5">
      {appNavGroups.map((group, index) => {
        const items = group.items.filter((item) => !item.roles || item.roles.includes(role));
        if (items.length === 0) return null;
        const headingId = group.label ? `app-nav-group-${index}` : undefined;
        return (
          <div key={group.label ?? "main"}>
            {group.label && (
              <p id={headingId} className="mb-1.5 px-3 text-xs font-medium text-ink-soft">
                {t(group.label)}
              </p>
            )}
            <ul className="space-y-0.5" aria-labelledby={headingId}>
              {items.map(({ segment, label, icon: Icon }) => {
                const active = isAppNavActive(pathname, slug, segment);
                return (
                  <li key={label}>
                    <Link
                      href={orgHref(slug, segment)}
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
