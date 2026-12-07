import Link from "next/link";
import { Plus, Stamp } from "lucide-react";
import { AppPageHeader } from "@/components/app/AppPageHeader";
import { orgHref } from "@/components/app/nav";
import { buttonStyles } from "@/components/site/button-styles";
import { getLanguage, getT } from "@/contexts/language/server";
import type { Organization, Viewer } from "@/lib/auth/session-types";
import { cn } from "@/lib/utils";
import { getOverview } from "../server";
import { dayPartInJakarta } from "../service";
import { GetStarted } from "./GetStarted";
import { IssuanceChart } from "./IssuanceChart";
import { OverviewStats } from "./OverviewStats";
import { QuickActions } from "./QuickActions";
import { RecentCertificates } from "./RecentCertificates";
import { TemplateShelf } from "./TemplateShelf";

interface OverviewContentProps {
  viewer: Viewer;
  organization: Organization;
}

/**
 * /org/[org]: a greeting, the organization's numbers, issuance over the last months and the newest
 * certificates on the left; the next step (or shortcuts) and the latest templates on the right.
 */
export async function OverviewContent({ viewer, organization }: OverviewContentProps) {
  const [t, language] = await Promise.all([getT(), getLanguage()]);
  const now = new Date();
  const overview = await getOverview(organization.id);
  const canDesign = organization.role !== "staff";
  const today = new Intl.DateTimeFormat(language === "id" ? "id-ID" : "en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(now);

  return (
    <>
      <AppPageHeader
        title={t(`app.greeting.${dayPartInJakarta(now)}`, { name: viewer.name })}
        description={t("app.overview.lead", { date: today, org: organization.name })}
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
      <div className="space-y-5">
        <OverviewStats counts={overview.counts} />
        <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_22.5rem]">
          <div className="min-w-0 space-y-5">
            <IssuanceChart slug={organization.slug} months={overview.issuance} />
            <RecentCertificates
              slug={organization.slug}
              certificates={overview.recentCertificates}
            />
          </div>
          {/* While setting up, the next step comes first on narrow screens. */}
          <div
            className={cn(
              "grid min-w-0 gap-5 md:grid-cols-2 xl:grid-cols-1",
              overview.checklist.next && "order-first xl:order-none",
            )}
          >
            {overview.checklist.next ? (
              <GetStarted slug={organization.slug} checklist={overview.checklist} />
            ) : (
              <QuickActions slug={organization.slug} canDesign={canDesign} />
            )}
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
