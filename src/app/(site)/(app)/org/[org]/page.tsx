import type { Metadata } from "next";
import { getT } from "@/contexts/language/server";
import { OverviewContent } from "@/features/overview";
import { requireOrganization } from "@/lib/auth/session";

export async function generateMetadata({ params }: PageProps<"/org/[org]">): Promise<Metadata> {
  const { org } = await params;
  const [t, organization] = await Promise.all([getT(), requireOrganization(org)]);
  return { title: t("app.meta.title", { page: t("app.nav.overview"), org: organization.name }) };
}

export default async function OverviewPage({ params }: PageProps<"/org/[org]">) {
  const { org } = await params;
  const organization = await requireOrganization(org);
  return <OverviewContent organization={organization} />;
}
