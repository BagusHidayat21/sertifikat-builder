import type { Metadata } from "next";
import { getT } from "@/contexts/language/server";
import { RecipientsContent } from "@/features/members/components/recipients/RecipientsContent";
import { requireOrganization } from "@/lib/auth/session";
import { readListParams } from "@/lib/utils/list-params";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("app.nav.recipients") };
}

export default async function RecipientsPage({
  params,
  searchParams,
}: PageProps<"/org/[org]/recipients">) {
  const { org } = await params;
  const organization = await requireOrganization(org);
  return (
    <RecipientsContent organization={organization} params={readListParams(await searchParams)} />
  );
}
