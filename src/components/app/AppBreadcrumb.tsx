"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { useLanguage } from "@/contexts/language";
import { currentAppNavItem, orgHref } from "./nav";

/** "Organization › Section" in the top bar, following the page being viewed. */
export function AppBreadcrumb({ slug, orgName }: { slug: string; orgName: string }) {
  const { t } = useLanguage();
  const pathname = usePathname();
  const current = currentAppNavItem(pathname, slug);

  return (
    <nav aria-label={t("app.breadcrumb")} className="hidden min-w-0 lg:block">
      <ol className="flex min-w-0 items-center gap-1.5 text-sm">
        <li className="min-w-0">
          <Link
            href={orgHref(slug)}
            className="block truncate rounded-md text-ink-soft transition-colors hover:text-ink"
          >
            {orgName}
          </Link>
        </li>
        <li aria-hidden="true">
          <ChevronRight className="size-4 text-ink-soft/60" />
        </li>
        <li aria-current="page" className="shrink-0 font-semibold text-ink">
          {t(current.label)}
        </li>
      </ol>
    </nav>
  );
}
