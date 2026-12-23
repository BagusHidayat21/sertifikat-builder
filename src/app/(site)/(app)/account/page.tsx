import type { Metadata } from "next";
import { PersonalShell } from "@/components/app/PersonalShell";
import { getT } from "@/contexts/language/server";
import { AccountContent } from "@/features/profile/components/account/AccountContent";
import { getMyProfile } from "@/features/profile/server";
import { getMyOrganizations, requireViewer } from "@/lib/auth/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("app.account.title") };
}

/**
 * The viewer's account page inside the Personal workspace (keeps the PersonalShell sidebar and
 * workspace switcher consistent; org-scoped account links still open `/org/[org]/account`).
 */
export default async function AccountPage() {
  const viewer = await requireViewer("/account");
  const [t, organizations, profile] = await Promise.all([
    getT(),
    getMyOrganizations(),
    getMyProfile(),
  ]);
  if (!profile) return null;
  return (
    <PersonalShell viewer={viewer} organizations={organizations} title={t("app.account.title")}>
      <AccountContent profile={profile} organizations={organizations} />
    </PersonalShell>
  );
}
