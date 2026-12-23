import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PersonalShell } from "@/components/app/PersonalShell";
import { orgHref } from "@/components/app/nav";
import { getT } from "@/contexts/language/server";
import { AccountContent } from "@/features/profile/components/account/AccountContent";
import { getMyProfile } from "@/features/profile/server";
import { getMyOrganizations, requireViewer } from "@/lib/auth/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("app.account.title") };
}

/**
 * The account page from outside an organization (and the target of the old /profile). With an
 * organization it opens inside that organization's frame, so the sidebar is there; without one it
 * uses the plain account frame.
 */
export default async function AccountPage() {
  const viewer = await requireViewer("/account");
  const organizations = await getMyOrganizations();
  if (organizations.length > 0) redirect(orgHref(organizations[0].slug, "account"));

  const profile = await getMyProfile();
  if (!profile) return null;
  const t = await getT();
  return (
    <PersonalShell viewer={viewer} title={t("app.account.title")}>
      <AccountContent profile={profile} organizations={organizations} />
    </PersonalShell>
  );
}
