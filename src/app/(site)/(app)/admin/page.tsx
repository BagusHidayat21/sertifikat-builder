import type { Metadata } from "next";
import { getT } from "@/contexts/language/server";
import { AdminOverviewView } from "@/features/admin/components/AdminOverviewView";
import { getAdminOverview, getAdminRecentOrders } from "@/features/admin/server";
import { canPlatform } from "@/lib/auth/permissions";
import { requirePlatformViewer } from "@/lib/auth/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("admin.overview.title") };
}

export default async function AdminOverviewPage() {
  const viewer = await requirePlatformViewer("/admin");
  const [overview, recentOrders] = await Promise.all([
    getAdminOverview(),
    getAdminRecentOrders(15),
  ]);

  return (
    <AdminOverviewView
      overview={overview}
      recentOrders={recentOrders}
      canViewRevenue={canPlatform(viewer.platformRole, "view_revenue")}
    />
  );
}
