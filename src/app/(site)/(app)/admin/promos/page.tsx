import type { Metadata } from "next";
import { AppPageHeader } from "@/components/app/AppPageHeader";
import { getT } from "@/contexts/language/server";
import { PromoCodesManager } from "@/features/admin/components/PromoCodesManager";
import { getAdminPromoCodes } from "@/features/admin/server";
import { requirePlatformViewer } from "@/lib/auth/session";
import { getUserTimeZone } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("admin.promos.title") };
}

export default async function AdminPromosPage() {
  await requirePlatformViewer("/admin/promos", "manage_promos");
  const [t, promos, timeZone] = await Promise.all([getT(), getAdminPromoCodes(), getUserTimeZone()]);

  return (
    <div className="space-y-4">
      <AppPageHeader title={t("admin.promos.title")} description={t("admin.promos.lead")} />
      <PromoCodesManager promos={promos} timeZone={timeZone} />
    </div>
  );
}
