import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { getT } from "@/contexts/language/server";
import { AdminTenantDetailView } from "@/features/admin/components/AdminTenantDetailView";
import { getAdminTenantDetail } from "@/features/admin/server";
import { canPlatform } from "@/lib/auth/permissions";
import { requirePlatformViewer } from "@/lib/auth/session";
import { getUserTimeZone } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("admin.tenants.title") };
}

export default async function AdminTenantDetailPage({
  params,
}: PageProps<"/admin/tenants/[id]">) {
  const { id } = await params;
  const viewer = await requirePlatformViewer(`/admin/tenants/${id}`, "view_all_tenants");

  if (!z.uuid().safeParse(id).success) notFound();

  const [detail, timeZone] = await Promise.all([getAdminTenantDetail(id), getUserTimeZone()]);
  if (!detail) notFound();

  return (
    <AdminTenantDetailView
      detail={detail}
      timeZone={timeZone}
      canAdjustWallet={canPlatform(viewer.platformRole, "adjust_wallet")}
      canSuspend={canPlatform(viewer.platformRole, "suspend_tenant_billing")}
      canManageExempt={canPlatform(viewer.platformRole, "manage_pricing")}
      canViewRevenue={canPlatform(viewer.platformRole, "view_revenue")}
    />
  );
}
