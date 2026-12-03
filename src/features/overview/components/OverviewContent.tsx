import Link from "next/link";
import { Plus, Stamp } from "lucide-react";
import { AppPageHeader } from "@/components/app/AppPageHeader";
import { orgHref } from "@/components/app/nav";
import { buttonStyles } from "@/components/site/button-styles";
import { getT } from "@/contexts/language/server";
import type { Organization } from "@/lib/auth/session-types";
import { getOverview } from "../server";
import { GetStarted } from "./GetStarted";
import { OverviewStats } from "./OverviewStats";

/** /org/[org]: the organization at a glance and what to do next. */
export async function OverviewContent({ organization }: { organization: Organization }) {
  const t = await getT();
  const { counts, checklist } = await getOverview(organization.id);
  const canDesign = organization.role !== "staff";

  return (
    <>
      <AppPageHeader
        title={organization.name}
        description={t("app.overview.lead")}
        actions={
          <>
            {canDesign && (
              <Link
                href={orgHref(organization.slug, "template/baru")}
                className={buttonStyles({ variant: "secondary", size: "sm" })}
              >
                <Plus aria-hidden="true" />
                {t("app.action.newTemplate")}
              </Link>
            )}
            <Link
              href={orgHref(organization.slug, "penerbitan/baru")}
              className={buttonStyles({ size: "sm" })}
            >
              <Stamp aria-hidden="true" />
              {t("app.action.issue")}
            </Link>
          </>
        }
      />
      <div className="space-y-8">
        <OverviewStats counts={counts} />
        {checklist.next && <GetStarted slug={organization.slug} checklist={checklist} />}
      </div>
    </>
  );
}
