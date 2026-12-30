import type { Metadata } from "next";
import { getT } from "@/contexts/language/server";
import { HelpCenter } from "@/features/help/components/HelpCenter";
import { listOrgSupportTickets } from "@/features/help/server";
import { requireOrganization } from "@/lib/auth/session";
import { getUserTimeZone } from "@/lib/i18n/server";

export async function generateMetadata({ params }: PageProps<"/org/[org]/help">): Promise<Metadata> {
  const { org } = await params;
  const [t, organization] = await Promise.all([getT(), requireOrganization(org)]);
  return { title: t("app.meta.title", { page: t("app.nav.help"), org: organization.name }) };
}

export default async function OrgHelpPage({ params }: PageProps<"/org/[org]/help">) {
  const { org } = await params;
  const organization = await requireOrganization(org);
  const [{ tickets, tableReady }, timeZone] = await Promise.all([
    listOrgSupportTickets(organization.id),
    getUserTimeZone(),
  ]);

  return (
    <HelpCenter
      organizationSlug={organization.slug}
      initialTickets={tickets}
      tableReady={tableReady}
      timeZone={timeZone}
    />
  );
}
