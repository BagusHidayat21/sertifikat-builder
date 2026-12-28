import type { Metadata } from "next";
import { getT } from "@/contexts/language/server";
import { CertificatesContent } from "@/features/certificates/components/list/CertificatesContent";
import { requireOrganization } from "@/lib/auth/session";
import { isValidRetentionStatus } from "@/lib/billing/retention";
import { readListParams } from "@/lib/utils/list-params";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("app.nav.certificates") };
}

export default async function CertificatesPage({
  params,
  searchParams,
}: PageProps<"/org/[org]/certificates">) {
  const { org } = await params;
  const organization = await requireOrganization(org);
  const query = await searchParams;
  const { q, page, perPage } = readListParams(query);
  const template =
    typeof query.template === "string" && /^[0-9a-f-]{36}$/i.test(query.template)
      ? query.template
      : "";
  const status = query.status === "valid" || query.status === "expired" ? query.status : "";
  const retention = isValidRetentionStatus(query.retention) ? query.retention : "";
  const batch = typeof query.batch === "string" ? query.batch.trim().slice(0, 120) : "";
  const view = query.view === "grouped" ? "grouped" : "list";
  return (
    <CertificatesContent
      organization={organization}
      filters={{ q, page, perPage, template, status, retention, batch }}
      view={view}
    />
  );
}
