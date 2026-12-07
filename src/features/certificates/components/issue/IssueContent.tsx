import Link from "next/link";
import { Stamp } from "lucide-react";
import { AppPageHeader } from "@/components/app/AppPageHeader";
import { orgHref } from "@/components/app/nav";
import { buttonStyles } from "@/components/site/button-styles";
import { getT } from "@/contexts/language/server";
import { hasOrgRole, type Organization } from "@/lib/auth/session-types";
import type { IssueBatch } from "../../issue-batches";
import type { BatchOptionsResult, CertificateRow, IssueHistoryFilters } from "../../server";
import { IssueHistory } from "./IssueHistory";
import { type IssueTemplateCard, IssueTemplates } from "./IssueTemplates";

interface IssueContentProps {
  organization: Organization;
  templates: IssueTemplateCard[];
  batches: IssueBatch<CertificateRow>[];
  filters: IssueHistoryFilters;
  templateOptions: { id: string; name: string }[];
  batchOptions: BatchOptionsResult;
}

/** /org/[org]/penerbitan: start an issue from a template, and look back at past issues. */
export async function IssueContent({
  organization,
  templates,
  batches,
  filters,
  templateOptions,
  batchOptions,
}: IssueContentProps) {
  const t = await getT();
  const anyReady = templates.some((template) => template.ready);

  return (
    <>
      <AppPageHeader
        title={t("app.nav.batches")}
        description={t("app.issue.lead")}
        actions={
          anyReady && (
            <Link
              href={orgHref(organization.slug, "penerbitan/baru")}
              className={buttonStyles({ size: "sm" })}
            >
              <Stamp aria-hidden="true" />
              {t("app.action.issue")}
            </Link>
          )
        }
      />

      <div className="space-y-5">
        <IssueTemplates slug={organization.slug} templates={templates} />
        <IssueHistory
          slug={organization.slug}
          canManage={hasOrgRole(organization.role, ["owner", "manager"])}
          batches={batches}
          filters={filters}
          templateOptions={templateOptions}
          batchOptions={batchOptions}
        />
      </div>
    </>
  );
}
