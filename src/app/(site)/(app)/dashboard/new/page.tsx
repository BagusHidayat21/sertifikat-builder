import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PersonalShell } from "@/components/app/PersonalShell";
import { getT } from "@/contexts/language/server";
import { CreateOrganizationPanel } from "@/features/tenants/components/workspace/CreateOrganizationPanel";
import { getMyOrganizations, requireViewer } from "@/lib/auth/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("app.org.createTitle") };
}

/**
 * Create a new Free Tier organization. Requires a signed-in user with a confirmed email
 * (or global owner role); the `create_organization` RPC enforces the 3-org cap for regular users.
 */
export default async function NewOrganizationPage() {
  const viewer = await requireViewer("/dashboard/new");
  if (viewer.role !== "owner" && !viewer.emailConfirmed) redirect("/dashboard?semua=1");

  const [t, organizations] = await Promise.all([getT(), getMyOrganizations()]);
  const ownedCount = organizations.filter((org) => org.role === "owner").length;
  return (
    <PersonalShell viewer={viewer} organizations={organizations} title={t("app.org.createTitle")}>
      <CreateOrganizationPanel
        first={organizations.length === 0}
        ownedCount={ownedCount}
        unlimited={viewer.role === "owner"}
        showBackLink
      />
    </PersonalShell>
  );
}
