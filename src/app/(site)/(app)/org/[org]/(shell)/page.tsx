import type { Metadata } from "next";
import { getT } from "@/contexts/language/server";
import { OverviewContent } from "@/features/overview";
import { parseOverviewRange } from "@/features/overview/service";
import { requireOrganization, requireViewer } from "@/lib/auth/session";

export async function generateMetadata({ params }: PageProps<"/org/[org]">): Promise<Metadata> {
  const { org } = await params;
  const [t, organization] = await Promise.all([getT(), requireOrganization(org)]);
  return { title: t("app.meta.title", { page: t("app.nav.overview"), org: organization.name }) };
}

export default async function OverviewPage({ params, searchParams }: PageProps<"/org/[org]">) {
  const [{ org }, sp] = await Promise.all([params, searchParams]);
  const [viewer, organization] = await Promise.all([
    requireViewer(`/org/${org}`),
    requireOrganization(org),
  ]);
  const range = parseOverviewRange(sp.range);
  return <OverviewContent viewer={viewer} organization={organization} range={range} />;
}
