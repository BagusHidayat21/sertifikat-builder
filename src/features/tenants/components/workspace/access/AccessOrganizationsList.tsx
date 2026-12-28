import Link from "next/link";
import { ChevronRight, Plus } from "lucide-react";
import { OrgMark } from "@/components/app/OrgMark";
import { orgHref } from "@/components/app/nav";
import { buttonStyles } from "@/components/site/button-styles";
import type { getT } from "@/contexts/language/server";
import type { Organization } from "@/lib/auth/session-types";

type TranslateFn = Awaited<ReturnType<typeof getT>>;

interface AccessOrganizationsListProps {
  t: TranslateFn;
  organizations: Organization[];
  canCreate: boolean;
}

export function AccessOrganizationsList({
  t,
  organizations,
  canCreate,
}: AccessOrganizationsListProps) {
  if (organizations.length === 0) return null;

  return (
    <section className="rounded-2xl border border-line bg-paper p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-ink">{t("app.org.yours")}</h2>
          <p className="mt-0.5 text-sm text-ink-soft">{t("app.access.orgsSectionLead")}</p>
        </div>
        {canCreate && (
          <Link
            href="/dashboard/new"
            className={buttonStyles({ variant: "secondary", size: "sm" })}
          >
            <Plus aria-hidden="true" />
            {t("app.org.create")}
          </Link>
        )}
      </div>
      <ul className="mt-4 divide-y divide-line overflow-hidden rounded-xl border border-line">
        {organizations.map((org) => (
          <li key={org.slug}>
            <Link
              href={orgHref(org.slug)}
              className="group flex items-center gap-3.5 px-4 py-3 transition-colors hover:bg-surface/70"
            >
              <OrgMark name={org.name} logoUrl={org.logoUrl} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-ink">{org.name}</span>
                <span className="block text-xs text-ink-soft sm:hidden">
                  {t(`app.role.${org.role}`)}
                </span>
              </span>
              <span className="hidden shrink-0 rounded-full border border-line px-2.5 py-0.5 text-xs font-medium text-ink-soft sm:inline">
                {t(`app.role.${org.role}`)}
              </span>
              <ChevronRight
                className="size-4 shrink-0 text-ink-soft transition-transform motion-safe:group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
