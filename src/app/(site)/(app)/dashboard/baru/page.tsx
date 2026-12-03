import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AccountFrame } from "@/components/app/AccountFrame";
import { getT } from "@/contexts/language/server";
import { CreateOrganizationPanel } from "@/features/tenants/components/workspace/CreateOrganizationPanel";
import { requireViewer } from "@/lib/auth/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("app.org.createTitle") };
}

/** A new organization. Only accounts with the global owner role may create one. */
export default async function NewOrganizationPage() {
  const viewer = await requireViewer("/dashboard/baru");
  if (viewer.role !== "owner") redirect("/dashboard?semua=1");

  return (
    <AccountFrame viewer={viewer}>
      <CreateOrganizationPanel />
    </AccountFrame>
  );
}
