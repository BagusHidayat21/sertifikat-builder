import Link from "next/link";
import { ChevronRight, Plus } from "lucide-react";
import { OrgMark } from "@/components/app/OrgMark";
import { orgHref } from "@/components/app/nav";
import { buttonStyles } from "@/components/site/button-styles";
import { getT } from "@/contexts/language/server";
import type { Organization, Viewer } from "@/lib/auth/session-types";
import { CreateOrganizationPanel } from "./CreateOrganizationPanel";
import { IssuerAccessCard, type RecentCertificateSummary } from "./IssuerAccessCard";

interface OrganizationPickerProps {
  viewer: Viewer;
  organizations: Organization[];
  certificateCount?: number;
  recentCertificates?: RecentCertificateSummary[];
}

/**
 * /dashboard. With organizations: pick one. Without: an owner creates the first one; anyone else
 * gets the personal dashboard hub (certificates, quick verify, join by invite, account links).
 */
export async function OrganizationPicker({
  viewer,
  organizations,
  certificateCount,
  recentCertificates,
}: OrganizationPickerProps) {
  const t = await getT();

  if (organizations.length === 0) {
    return viewer.role === "owner" ? (
      <CreateOrganizationPanel first />
    ) : (
      <IssuerAccessCard
        name={viewer.name}
        email={viewer.email}
        emailConfirmed={viewer.emailConfirmed}
        certificateCount={certificateCount}
        recentCertificates={recentCertificates}
      />
    );
  }

  return (
    <section aria-labelledby="org-pick">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 id="org-pick" className="text-[1.75rem] font-bold leading-tight text-ink">
            {t("app.org.pickTitle")}
          </h1>
          <p className="mt-2 text-[0.9375rem] text-ink-soft">
            {t("app.org.pickLead", { name: viewer.name })}
          </p>
        </div>
        {viewer.role === "owner" && (
          <Link
            href="/dashboard/new"
            className={buttonStyles({ variant: "secondary", size: "sm" })}
          >
            <Plus aria-hidden="true" />
            {t("app.org.create")}
          </Link>
        )}
      </div>

      <ul className="mt-6 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-paper">
        {organizations.map((org) => (
          <li key={org.slug}>
            <Link
              href={orgHref(org.slug)}
              className="group flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-surface/70"
            >
              <OrgMark name={org.name} logoUrl={org.logoUrl} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-ink">{org.name}</span>
                <span className="block text-sm text-ink-soft sm:hidden">
                  {t(`app.role.${org.role}`)}
                </span>
              </span>
              <span className="hidden shrink-0 rounded-full border border-line px-2.5 py-0.5 text-xs font-medium text-ink-soft sm:inline">
                {t(`app.role.${org.role}`)}
              </span>
              <ChevronRight
                className="size-5 shrink-0 text-ink-soft transition-transform motion-safe:group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
