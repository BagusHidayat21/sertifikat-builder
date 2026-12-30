import type { Metadata } from "next";
import { getT } from "@/contexts/language/server";
import { CertificatesContent } from "@/features/certificates/components/list/CertificatesContent";
import type { CertificateEmailFilter, CertificateSort } from "@/features/certificates/server";
import { requireOrganization } from "@/lib/auth/session";
import { isValidRetentionStatus } from "@/lib/billing/retention";
import { readListParams } from "@/lib/utils/list-params";

const VALID_SORTS = new Set<CertificateSort>([
  "newest",
  "oldest",
  "name_asc",
  "name_desc",
  "number_asc",
  "number_desc",
]);

function readIsoDate(value: string | string[] | undefined): string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : "";
}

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
  const email: CertificateEmailFilter | "" =
    query.email === "sent" || query.email === "unsent" ? query.email : "";
  const dateFrom = readIsoDate(query.dateFrom);
  const dateTo = readIsoDate(query.dateTo);
  const sort: CertificateSort | "" =
    typeof query.sort === "string" && VALID_SORTS.has(query.sort as CertificateSort)
      ? (query.sort as CertificateSort)
      : "";
  const batch = typeof query.batch === "string" ? query.batch.trim().slice(0, 120) : "";
  const view =
    query.view === "grouped" ? "grouped" : query.view === "card" ? "card" : "list";
  return (
    <CertificatesContent
      organization={organization}
      filters={{ q, page, perPage, template, status, retention, email, dateFrom, dateTo, sort, batch }}
      view={view}
    />
  );
}
