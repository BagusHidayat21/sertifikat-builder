import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AccountFrame } from "@/components/app/AccountFrame";
import { orgHref } from "@/components/app/nav";
import { getT } from "@/contexts/language/server";
import { OrganizationPicker } from "@/features/tenants/components/workspace/OrganizationPicker";
import { listMyCertificates } from "@/features/verification/server";
import { getMyOrganizations, requireViewer } from "@/lib/auth/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("app.dashboard.metaTitle") };
}

/**
 * Where signing in lands.
 * - One organization: straight into it.
 * - Several: a list (also reached with ?semua=1 from the switcher).
 * - None + plain `user` with confirmed email and certificates: straight to /my-certificates
 *   (unless ?semua=1 is explicitly requested so they can still view the invite / access page).
 * - None otherwise: create the first organization (owner) or show invite + recipient portal card.
 */
export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const viewer = await requireViewer("/dashboard");
  const organizations = await getMyOrganizations();
  const { semua } = await searchParams;
  if (organizations.length === 1 && !semua) redirect(orgHref(organizations[0].slug));

  let certificateCount: number | undefined;
  if (organizations.length === 0 && viewer.role !== "owner" && viewer.emailConfirmed) {
    const result = await listMyCertificates();
    if (!result.error) {
      certificateCount = result.items.length;
      if (!semua && certificateCount > 0) redirect("/my-certificates");
    }
  }

  return (
    <AccountFrame viewer={viewer}>
      <OrganizationPicker
        viewer={viewer}
        organizations={organizations}
        certificateCount={certificateCount}
      />
    </AccountFrame>
  );
}
