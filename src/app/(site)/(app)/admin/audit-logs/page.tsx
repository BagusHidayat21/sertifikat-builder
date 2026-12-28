import type { Metadata } from "next";
import { AppPageHeader } from "@/components/app/AppPageHeader";
import { getT } from "@/contexts/language/server";
import { AuditLogsView } from "@/features/admin/components/AuditLogsView";
import { getAdminAuditLogs } from "@/features/admin/server";
import { requirePlatformViewer } from "@/lib/auth/session";
import { readListParams } from "@/lib/utils/list-params";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("admin.audit.title") };
}

export default async function AdminAuditLogsPage({
  searchParams,
}: PageProps<"/admin/audit-logs">) {
  await requirePlatformViewer("/admin/audit-logs", "view_audit_logs");
  const sp = await searchParams;
  const { page, perPage } = readListParams(sp);
  const actionRaw = Array.isArray(sp.action) ? sp.action[0] : sp.action;
  const resourceRaw = Array.isArray(sp.resource) ? sp.resource[0] : sp.resource;
  const actionFilter = (actionRaw ?? "").trim();
  const resourceFilter = resourceRaw || "all";

  const [t, { logs, total }] = await Promise.all([
    getT(),
    getAdminAuditLogs({ action: actionFilter, resourceType: resourceFilter, page, perPage }),
  ]);

  return (
    <div className="space-y-4">
      <AppPageHeader title={t("admin.audit.title")} description={t("admin.audit.lead")} />
      <AuditLogsView
        logs={logs}
        total={total}
        page={page}
        perPage={perPage}
        actionFilter={actionFilter}
        resourceFilter={resourceFilter}
      />
    </div>
  );
}
