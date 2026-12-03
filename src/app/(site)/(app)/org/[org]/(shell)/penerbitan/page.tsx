import type { Metadata } from "next";
import { getT } from "@/contexts/language/server";
import { IssueContent } from "@/features/certificates/components/issue/IssueContent";
import { listRecentIssues } from "@/features/certificates/server";
import { listTemplates } from "@/features/templates/server";
import { requireOrganization } from "@/lib/auth/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("app.nav.batches") };
}

export default async function IssuePage({ params }: PageProps<"/org/[org]/penerbitan">) {
  const { org } = await params;
  const organization = await requireOrganization(org);
  const [templates, batches] = await Promise.all([
    listTemplates(organization.id, ""),
    listRecentIssues(organization.id),
  ]);
  return <IssueContent organization={organization} templates={templates} batches={batches} />;
}
