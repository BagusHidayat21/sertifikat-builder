import type { Metadata } from "next";
import { AppPageHeader } from "@/components/app/AppPageHeader";
import { getT } from "@/contexts/language/server";
import { AdminSupportInbox } from "@/features/admin/components/AdminSupportInbox";
import { listAdminSupportTickets } from "@/features/help/server";
import { requirePlatformViewer } from "@/lib/auth/session";
import { getUserTimeZone } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("admin.support.title") };
}

export default async function AdminSupportPage({
  searchParams,
}: PageProps<"/admin/support">) {
  await requirePlatformViewer("/admin/support", "manage_support");
  const sp = await searchParams;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q) ?? "";
  const status = (Array.isArray(sp.status) ? sp.status[0] : sp.status) || "all";
  const priority = (Array.isArray(sp.priority) ? sp.priority[0] : sp.priority) || "all";

  const [t, { tickets, tableReady }, timeZone] = await Promise.all([
    getT(),
    listAdminSupportTickets({ q, status, priority }),
    getUserTimeZone(),
  ]);

  return (
    <div className="space-y-4">
      <AppPageHeader title={t("admin.support.title")} />
      <AdminSupportInbox
        tickets={tickets}
        tableReady={tableReady}
        initialQuery={q}
        initialStatus={status}
        initialPriority={priority}
        timeZone={timeZone}
      />
    </div>
  );
}
