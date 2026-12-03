import type { Metadata } from "next";
import { getT } from "@/contexts/language/server";
import { InviteAcceptance } from "@/features/auth";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("authPage.invite.metaTitle"), robots: { index: false } };
}

/** Invitation link to join an organization. The server checks the token when it is accepted. */
export default async function InvitePage({ params }: PageProps<"/invite/[token]">) {
  const { token } = await params;
  return <InviteAcceptance token={token} />;
}
