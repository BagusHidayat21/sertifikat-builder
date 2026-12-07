import type { Metadata } from "next";
import { getT } from "@/contexts/language/server";
import { IssueContent } from "@/features/certificates/components/issue/IssueContent";
import {
  listBatchOptions,
  listRecentIssues,
  listTemplateOptions,
} from "@/features/certificates/server";
import { listTemplates } from "@/features/templates/server";
import { requireOrganization } from "@/lib/auth/session";
import { readListParams } from "@/lib/utils/list-params";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("app.nav.batches") };
}

export default async function IssuePage({
  params,
  searchParams,
}: PageProps<"/org/[org]/penerbitan">) {
  const { org } = await params;
  const organization = await requireOrganization(org);
  const query = await searchParams;
  const { q } = readListParams(query);
  const template =
    typeof query.template === "string" && /^[0-9a-f-]{36}$/i.test(query.template)
      ? query.template
      : "";
  const batch = typeof query.batch === "string" ? query.batch.trim().slice(0, 120) : "";
  const filters = { q, template, batch };

  const [templates, batches, templateOptions, batchOptions] = await Promise.all([
    listTemplates(organization.id, ""),
    listRecentIssues(organization.id, filters),
    listTemplateOptions(organization.id),
    listBatchOptions(organization.id),
  ]);
  return (
    <IssueContent
      organization={organization}
      templates={templates}
      batches={batches}
      filters={filters}
      templateOptions={templateOptions}
      batchOptions={batchOptions}
    />
  );
}
