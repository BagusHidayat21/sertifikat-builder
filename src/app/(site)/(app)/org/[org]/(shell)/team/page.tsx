import type { Metadata } from "next";
import { orgHref } from "@/components/app/nav";
import { getT } from "@/contexts/language/server";
import { TeamContent } from "@/features/tenants/components/team/TeamContent";
import { requireOrganization, requireViewer } from "@/lib/auth/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("app.nav.team") };
}

export default async function TeamPage({ params }: PageProps<"/org/[org]/team">) {
  const { org } = await params;
  const [viewer, organization] = await Promise.all([
    requireViewer(orgHref(org, "team")),
    requireOrganization(org),
  ]);
  return <TeamContent organization={organization} viewer={viewer} />;
}
