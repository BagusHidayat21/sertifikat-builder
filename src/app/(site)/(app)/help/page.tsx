import type { Metadata } from "next";
import { PersonalShell } from "@/components/app/PersonalShell";
import { getT } from "@/contexts/language/server";
import { HelpCenter } from "@/features/help/components/HelpCenter";
import { listPersonalSupportTickets } from "@/features/help/server";
import { getMyOrganizations, requireViewer } from "@/lib/auth/session";
import { getUserTimeZone } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: t("app.nav.help"),
    robots: { index: false, follow: false },
  };
}

/** Personal Help Center (/help): guides and personal support tickets outside an organization. */
export default async function PersonalHelpPage() {
  const viewer = await requireViewer("/help");
  const [t, organizations, { tickets, tableReady }, timeZone] = await Promise.all([
    getT(),
    getMyOrganizations(),
    listPersonalSupportTickets(viewer.id),
    getUserTimeZone(),
  ]);

  return (
    <PersonalShell viewer={viewer} organizations={organizations} title={t("app.nav.help")}>
      <HelpCenter initialTickets={tickets} tableReady={tableReady} timeZone={timeZone} />
    </PersonalShell>
  );
}
