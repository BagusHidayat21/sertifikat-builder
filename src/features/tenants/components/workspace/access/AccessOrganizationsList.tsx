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
        <h2 className="text-base font-semibold text-ink">{t("app.org.yours")}</h2>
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
      <div className="mt-4 overflow-x-auto rounded-xl border border-line">
        <table className="w-full min-w-[420px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-line bg-surface/60 text-xs font-semibold text-ink-soft">
              <th scope="col" className="px-4 py-2.5 font-semibold">
                {t("app.org.name")}
              </th>
              <th scope="col" className="px-3 py-2.5 font-semibold">
                Slug
              </th>
              <th scope="col" className="px-3 py-2.5 font-semibold">
                {t("app.team.inviteRole")}
              </th>
              <th scope="col" className="w-16 px-4 py-2.5 text-right">
                <span className="sr-only">{t("app.list.actions")}</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {organizations.map((org) => (
              <tr key={org.slug} className="group transition-colors hover:bg-surface/50">
                <td className="px-4 py-2.5 align-middle">
                  <Link
                    href={orgHref(org.slug)}
                    className="flex items-center gap-3 font-semibold text-ink hover:text-brand-strong"
                  >
                    <OrgMark name={org.name} logoUrl={org.logoUrl} size="sm" />
                    <span className="truncate text-sm">{org.name}</span>
                  </Link>
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 align-middle font-mono text-[0.8125rem] text-ink-soft">
                  {org.slug}
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 align-middle">
                  <span className="inline-flex rounded-full border border-line bg-surface/60 px-2.5 py-0.5 text-xs font-medium text-ink-soft">
                    {t(`app.role.${org.role}`)}
                  </span>
                </td>
                <td className="px-4 py-2.5 text-right align-middle">
                  <Link
                    href={orgHref(org.slug)}
                    aria-label={org.name}
                    className="inline-flex items-center text-ink-soft transition-colors group-hover:text-ink"
                  >
                    <ChevronRight className="size-4" aria-hidden="true" />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
