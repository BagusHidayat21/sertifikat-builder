import type { Metadata } from "next";
import { AppPageHeader } from "@/components/app/AppPageHeader";
import { getT } from "@/contexts/language/server";
import { TopupPackagesManager } from "@/features/admin/components/TopupPackagesManager";
import { getAdminTopupPackages } from "@/features/admin/server";
import { requirePlatformViewer } from "@/lib/auth/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("admin.packages.title") };
}

export default async function AdminPackagesPage() {
  await requirePlatformViewer("/admin/packages", "manage_pricing");
  const [t, packages] = await Promise.all([getT(), getAdminTopupPackages()]);

  return (
    <div className="space-y-4">
      <AppPageHeader title={t("admin.packages.title")} description={t("admin.packages.lead")} />
      <TopupPackagesManager packages={packages} />
    </div>
  );
}
