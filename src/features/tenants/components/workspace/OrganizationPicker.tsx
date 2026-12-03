import Link from "next/link";
import { ChevronRight, Plus } from "lucide-react";
import { OrgMark } from "@/components/app/OrgMark";
import { orgHref } from "@/components/app/nav";
import { buttonStyles } from "@/components/site/button-styles";
import { getT } from "@/contexts/language/server";
import type { Organization, Viewer } from "@/lib/auth/session-types";
import { CreateOrganizationPanel } from "./CreateOrganizationPanel";
import { IssuerAccessCard } from "./IssuerAccessCard";

interface OrganizationPickerProps {
  viewer: Viewer;
  organizations: Organization[];
}

/**
 * /dashboard. With organizations: pick one. Without: an owner creates the first one; anyone else
 * learns that they need an invitation, or can turn on issuer access for themselves.
 */
export async function OrganizationPicker({ viewer, organizations }: OrganizationPickerProps) {
  const t = await getT();

  if (organizations.length === 0) {
    return viewer.role === "owner" ? <CreateOrganizationPanel first /> : <IssuerAccessCard />;
  }

  return (
    <section aria-labelledby="org-pick">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1
            id="org-pick"
            className="font-display text-[1.75rem] font-bold leading-tight text-ink"
          >
            {t("app.org.pickTitle")}
          </h1>
          <p className="mt-2 text-ink-soft">{t("app.org.pickLead", { name: viewer.name })}</p>
        </div>
        {viewer.role === "owner" && (
          <Link
            href="/dashboard/baru"
            className={buttonStyles({ variant: "secondary", size: "sm" })}
          >
            <Plus aria-hidden="true" />
            {t("app.org.create")}
          </Link>
        )}
      </div>

      <ul className="mt-8 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-paper">
        {organizations.map((org) => (
          <li key={org.slug}>
            <Link
              href={orgHref(org.slug)}
              className="flex items-center gap-4 px-5 py-4 transition-colors hover:bg-surface"
            >
              <OrgMark name={org.name} logoUrl={org.logoUrl} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-ink">{org.name}</span>
                <span className="block text-sm text-ink-soft">{t(`app.role.${org.role}`)}</span>
              </span>
              <ChevronRight className="size-5 text-ink-soft" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
