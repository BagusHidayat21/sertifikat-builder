import type { Metadata } from "next";
import { getT } from "@/contexts/language/server";
import { TemplatesContent } from "@/features/templates/components/library/TemplatesContent";
import { requireOrganization } from "@/lib/auth/session";
import { readListParams } from "@/lib/utils/list-params";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("app.nav.templates") };
}

export default async function TemplatesPage({
  params,
  searchParams,
}: PageProps<"/org/[org]/templates">) {
  const { org } = await params;
  const organization = await requireOrganization(org);
  const { q } = readListParams(await searchParams);
  return <TemplatesContent organization={organization} q={q} />;
}
