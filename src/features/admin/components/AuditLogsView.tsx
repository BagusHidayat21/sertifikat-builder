import type { Route } from "next";
import Link from "next/link";
import { Pagination } from "@/components/app/Pagination";
import { buttonStyles } from "@/components/site/button-styles";
import { inputStyles } from "@/components/site/input-styles";
import { getLanguage, getT } from "@/contexts/language/server";
import { formatDateTime } from "@/lib/i18n/format";
import { getUserTimeZone } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";
import type { AdminAuditLogRow } from "../types";

interface AuditLogsViewProps {
  logs: AdminAuditLogRow[];
  total: number;
  page: number;
  perPage: number;
  actionFilter: string;
  resourceFilter: string;
}

const RESOURCE_TYPES = [
  "all",
  "topup_package",
  "pricing_catalog",
  "platform_setting",
  "promo_code",
  "tenant",
  "tenant_wallet",
  "topup_order",
  "certificate",
] as const;

/** Server-rendered immutable platform audit log viewer (`/admin/audit-logs`). */
export async function AuditLogsView({
  logs,
  total,
  page,
  perPage,
  actionFilter,
  resourceFilter,
}: AuditLogsViewProps) {
  const [t, language, timeZone] = await Promise.all([getT(), getLanguage(), getUserTimeZone()]);

  return (
    <div className="space-y-3">
      <form
        method="get"
        action="/admin/audit-logs"
        className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-paper p-3"
      >
        <input
          type="search"
          name="action"
          defaultValue={actionFilter}
          placeholder={t("admin.audit.actionPlaceholder")}
          className={cn(inputStyles, "h-8 min-w-[14rem] flex-1 text-xs")}
        />
        <select
          name="resource"
          defaultValue={resourceFilter}
          aria-label={t("admin.audit.resource")}
          className={cn(inputStyles, "h-8 w-44 text-xs")}
        >
          {RESOURCE_TYPES.map((rt) => (
            <option key={rt} value={rt}>
              {rt === "all" ? t("admin.audit.allResources") : rt}
            </option>
          ))}
        </select>
        <button type="submit" className={buttonStyles({ size: "sm", className: "h-8 px-3 text-xs" })}>
          {t("common.search")}
        </button>
      </form>

      <section className="overflow-hidden rounded-2xl border border-line bg-paper">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-line bg-surface/60 font-semibold text-ink-soft">
                <th className="px-4 py-2.5">{t("admin.col.date")}</th>
                <th className="px-3 py-2.5">{t("admin.audit.action")}</th>
                <th className="px-3 py-2.5">{t("admin.audit.actor")}</th>
                <th className="px-3 py-2.5">{t("admin.audit.resource")}</th>
                <th className="px-4 py-2.5">{t("admin.audit.metadata")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-ink-soft">
                    {t("admin.audit.empty")}
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="align-top hover:bg-surface/40">
                    <td className="whitespace-nowrap px-4 py-2.5 text-ink-soft">
                      {formatDateTime(log.createdAt, { language, timeZone })}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 font-mono font-semibold text-ink">
                      {log.action}
                    </td>
                    <td className="px-3 py-2.5 text-ink-soft">
                      <p className="text-ink">{log.actorEmail ?? "system"}</p>
                      {log.actorRole && (
                        <p className="font-mono text-[0.6875rem]">{log.actorRole}</p>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <p className="font-mono text-ink">{log.resourceType}</p>
                      {log.tenantId && log.tenantName ? (
                        <Link
                          href={`/admin/tenants/${log.tenantId}` as Route}
                          className="text-[0.6875rem] text-brand-strong hover:underline"
                        >
                          {log.tenantName}
                        </Link>
                      ) : (
                        log.resourceId && (
                          <p className="font-mono text-[0.6875rem] text-ink-soft">
                            {log.resourceId.slice(0, 18)}
                          </p>
                        )
                      )}
                    </td>
                    <td className="max-w-md px-4 py-2.5">
                      <details>
                        <summary className="cursor-pointer font-mono text-[0.6875rem] text-brand-strong">
                          {Object.keys(log.metadata).length > 0
                            ? JSON.stringify(log.metadata).slice(0, 72)
                            : "{}"}
                        </summary>
                        <pre className="mt-1.5 overflow-x-auto rounded-lg bg-surface p-2 font-mono text-[0.6875rem] text-ink">
                          {JSON.stringify(log.metadata, null, 2)}
                        </pre>
                      </details>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          path="/admin/audit-logs"
          page={page}
          total={total}
          pageSize={perPage}
          params={{
            action: actionFilter || undefined,
            resource: resourceFilter !== "all" ? resourceFilter : undefined,
          }}
        />
      </section>
    </div>
  );
}
