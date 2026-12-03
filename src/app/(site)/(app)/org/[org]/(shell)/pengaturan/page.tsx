import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getT } from "@/contexts/language/server";
import { SettingsContent } from "@/features/tenants/components/settings/SettingsContent";
import { requireOrganization } from "@/lib/auth/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("app.nav.settings") };
}

/** Owner only: other roles get the same 404 as a section that does not exist. */
export default async function SettingsPage({ params }: PageProps<"/org/[org]/pengaturan">) {
  const { org } = await params;
  const organization = await requireOrganization(org);
  if (organization.role !== "owner") notFound();
  return <SettingsContent organization={organization} />;
}
