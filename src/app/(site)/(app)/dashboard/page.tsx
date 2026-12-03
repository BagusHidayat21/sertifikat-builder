import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AccountFrame } from "@/components/app/AccountFrame";
import { orgHref } from "@/components/app/nav";
import { getT } from "@/contexts/language/server";
import { OrganizationPicker } from "@/features/tenants/components/workspace/OrganizationPicker";
import { getMyOrganizations, requireViewer } from "@/lib/auth/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("app.dashboard.metaTitle") };
}

/**
 * Where signing in lands. One organization: straight into it. Several: a list (also reached with
 * ?semua=1 from the switcher). None: create the first one, or learn how to get access.
 */
export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const viewer = await requireViewer("/dashboard");
  const organizations = await getMyOrganizations();
  const { semua } = await searchParams;
  if (organizations.length === 1 && !semua) redirect(orgHref(organizations[0].slug));

  return (
    <AccountFrame viewer={viewer}>
      <OrganizationPicker viewer={viewer} organizations={organizations} />
    </AccountFrame>
  );
}
