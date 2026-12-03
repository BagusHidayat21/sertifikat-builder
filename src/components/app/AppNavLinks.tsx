"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLanguage } from "@/contexts/language";
import type { OrgRole } from "@/lib/auth/session-types";
import { cn } from "@/lib/utils";
import { appNav, isAppNavActive, orgHref } from "./nav";

interface AppNavLinksProps {
  slug: string;
  role: OrgRole;
  /** Called after a link is followed, e.g. to close the phone menu. */
  onNavigate?: () => void;
}

/** The sections of an organization. The current one is marked with aria-current="page". */
export function AppNavLinks({ slug, role, onNavigate }: AppNavLinksProps) {
  const { t } = useLanguage();
  const pathname = usePathname();

  return (
    <ul className="space-y-0.5">
      {appNav
        .filter((item) => !item.roles || item.roles.includes(role))
        .map(({ segment, label, icon: Icon }) => {
          const active = isAppNavActive(pathname, slug, segment);
          return (
            <li key={label}>
              <Link
                href={orgHref(slug, segment)}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-paper text-ink shadow-[inset_3px_0_0_rgb(var(--c-brand))]"
                    : "text-ink-soft hover:bg-paper/70 hover:text-ink",
                )}
              >
                <Icon
                  className={cn("size-[1.125rem] shrink-0", active && "text-brand-strong")}
                  aria-hidden="true"
                />
                {t(label)}
              </Link>
            </li>
          );
        })}
    </ul>
  );
}
