import type { Metadata } from "next";
import { getT } from "@/contexts/language/server";
import { AuthHeading, ResetPasswordForm } from "@/features/auth";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("authPage.reset.metaTitle"), robots: { index: false } };
}

/** Opened from the reset email, through /auth/callback, which signs the person in first. */
export default async function ResetPasswordPage() {
  const t = await getT();
  return (
    <div className="space-y-6">
      <AuthHeading title={t("authPage.reset.title")} lead={t("authPage.reset.lead")} />
      <ResetPasswordForm />
    </div>
  );
}
