import type { Metadata } from "next";
import { getT } from "@/contexts/language/server";
import { AuthHeading, ForgotPasswordForm } from "@/features/auth";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("authPage.forgot.metaTitle"), robots: { index: false } };
}

export default async function ForgotPasswordPage() {
  const t = await getT();
  return (
    <div className="space-y-8">
      <AuthHeading title={t("authPage.forgot.title")} lead={t("authPage.forgot.lead")} />
      <ForgotPasswordForm />
    </div>
  );
}
