import Link from "next/link";
import { Plus, Stamp } from "lucide-react";
import { AppPageHeader } from "@/components/app/AppPageHeader";
import { orgHref } from "@/components/app/nav";
import { buttonStyles } from "@/components/site/button-styles";
import { getT } from "@/contexts/language/server";
import type { Organization, Viewer } from "@/lib/auth/session-types";
import { getUserTimeZone } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";
import { getOverview } from "../server";
import { dayPartInTimeZone, type OverviewRange } from "../service";
import { GetStarted } from "./GetStarted";
import { IssuanceChart } from "./IssuanceChart";
import { OverviewStats } from "./OverviewStats";
import { QuickActions } from "./QuickActions";
import { RecentCertificates } from "./RecentCertificates";
import { TemplateShelf } from "./TemplateShelf";

interface OverviewContentProps {
  viewer: Viewer;
  organization: Organization;
  range?: OverviewRange;
}

/**
 * /org/[org]: a greeting, the organization's numbers, issuance over the selected range and the newest
 * certificates on the left; the next step (or shortcuts) and the latest templates on the right.
 */
export async function OverviewContent({
  viewer,
  organization,
  range = "6m",
}: OverviewContentProps) {
  const [t, timeZone] = await Promise.all([getT(), getUserTimeZone()]);
  const now = new Date();
  const overview = await getOverview(organization.id, range);
  const canDesign = organization.role !== "staff";

  return (
    <>
      <AppPageHeader
        title={t(`app.greeting.${dayPartInTimeZone(now, timeZone)}`, { name: viewer.name })}
        actions={
          <>
            {canDesign && (
              <Link
                href={orgHref(organization.slug, "templates/new")}
                className={buttonStyles({ variant: "secondary", size: "sm" })}
              >
                <Plus aria-hidden="true" />
                {t("app.action.newTemplate")}
              </Link>
            )}
            <Link
              href={orgHref(organization.slug, "issuance/new")}
              className={buttonStyles({ size: "sm" })}
            >
              <Stamp aria-hidden="true" />
              {t("app.action.issue")}
            </Link>
          </>
        }
      />
      <div className="space-y-4">
        <OverviewStats counts={overview.counts} />
        <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_22.5rem]">
          {/* Row 1 Left: Issuance Chart */}
          <div className="min-w-0 md:col-span-2 xl:col-span-1 xl:order-1">
            <IssuanceChart
              slug={organization.slug}
              months={overview.issuance}
              range={overview.range}
              granularity={overview.granularity}
            />
          </div>

          {/* Row 1 Right: Get Started or Quick Actions */}
          <div
            className={cn(
              "min-w-0 xl:order-2",
              overview.checklist.next && "order-first xl:order-2",
            )}
          >
            {overview.checklist.next ? (
              <GetStarted slug={organization.slug} checklist={overview.checklist} />
            ) : (
              <QuickActions slug={organization.slug} canDesign={canDesign} />
            )}
          </div>

          {/* Row 2 Left: Recent Certificates */}
          <div className="min-w-0 md:col-span-2 xl:col-span-1 xl:order-3">
            <RecentCertificates
              slug={organization.slug}
              certificates={overview.recentCertificates}
            />
          </div>

          {/* Row 2 Right: Template Shelf */}
          <div className="min-w-0 xl:order-4">
            <TemplateShelf
              slug={organization.slug}
              templates={overview.recentTemplates}
              canDesign={canDesign}
            />
          </div>
        </div>
      </div>
    </>
  );
}
