import type { Metadata } from "next";
import { orgHref } from "@/components/app/nav";
import { getT } from "@/contexts/language/server";
import { AccountContent } from "@/features/profile/components/account/AccountContent";
import { getMyProfile } from "@/features/profile/server";
import { getMyOrganizations, requireOrganization, requireViewer } from "@/lib/auth/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("app.account.title") };
}

/** The viewer's account, inside the organization's frame so the sidebar and top bar stay. */
export default async function OrganizationAccountPage({ params }: PageProps<"/org/[org]/account">) {
  const { org } = await params;
  await requireViewer(orgHref(org, "account"));
  await requireOrganization(org);
  const [profile, organizations] = await Promise.all([getMyProfile(), getMyOrganizations()]);
  if (!profile) return null;
  return <AccountContent profile={profile} organizations={organizations} />;
}
