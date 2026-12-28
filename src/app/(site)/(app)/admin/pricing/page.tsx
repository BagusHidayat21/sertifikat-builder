import type { Metadata } from "next";
import { AppPageHeader } from "@/components/app/AppPageHeader";
import { getT } from "@/contexts/language/server";
import { PricingCatalogManager } from "@/features/admin/components/PricingCatalogManager";
import { getAdminPricingAndSettings } from "@/features/admin/server";
import { requirePlatformViewer } from "@/lib/auth/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("admin.pricing.title") };
}

export default async function AdminPricingPage() {
  await requirePlatformViewer("/admin/pricing", "manage_pricing");
  const [t, data] = await Promise.all([getT(), getAdminPricingAndSettings()]);

  return (
    <div className="space-y-4">
      <AppPageHeader title={t("admin.pricing.title")} description={t("admin.pricing.lead")} />
      <PricingCatalogManager pricing={data.pricing} settings={data.settings} />
    </div>
  );
}
