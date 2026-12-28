import type { Metadata } from "next";
import { AppPageHeader } from "@/components/app/AppPageHeader";
import { Pagination } from "@/components/app/Pagination";
import { getT } from "@/contexts/language/server";
import { TenantsManager } from "@/features/admin/components/TenantsManager";
import { getAdminTenants } from "@/features/admin/server";
import { canPlatform } from "@/lib/auth/permissions";
import { requirePlatformViewer } from "@/lib/auth/session";
import { readListParams } from "@/lib/utils/list-params";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("admin.tenants.title") };
}

export default async function AdminTenantsPage({
  searchParams,
}: PageProps<"/admin/tenants">) {
  const viewer = await requirePlatformViewer("/admin/tenants", "view_all_tenants");
  const sp = await searchParams;
  const { q, page, perPage } = readListParams(sp);
  const currencyRaw = Array.isArray(sp.currency) ? sp.currency[0] : sp.currency;
  const statusRaw = Array.isArray(sp.status) ? sp.status[0] : sp.status;
  const currency = currencyRaw || "all";
  const status = statusRaw || "all";

  const [t, { tenants, total }] = await Promise.all([
    getT(),
    getAdminTenants({ q, currency, status, page, perPage }),
  ]);

  return (
    <div className="space-y-4">
      <AppPageHeader title={t("admin.tenants.title")} description={t("admin.tenants.lead")} />
      <TenantsManager
        tenants={tenants}
        initialQuery={q}
        initialCurrency={currency}
        initialStatus={status}
        canAdjustWallet={canPlatform(viewer.platformRole, "adjust_wallet")}
        canSuspend={canPlatform(viewer.platformRole, "suspend_tenant_billing")}
        canManageExempt={canPlatform(viewer.platformRole, "manage_pricing")}
      />
      <div className="overflow-hidden rounded-2xl border border-line bg-paper">
        <Pagination
          path="/admin/tenants"
          page={page}
          total={total}
          pageSize={perPage}
          params={{
            q: q || undefined,
            currency: currency !== "all" ? currency : undefined,
            status: status !== "all" ? status : undefined,
          }}
        />
      </div>
    </div>
  );
}
