import type { Metadata } from "next";
import Link from "next/link";
import { getT } from "@/contexts/language/server";
import { AuthHeading, SignInForm, authHref, safeNextPath } from "@/features/auth";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("authPage.signIn.metaTitle"), description: t("authPage.signIn.lead") };
}

export default async function SignInPage({ searchParams }: PageProps<"/login">) {
  const t = await getT();
  const { next } = await searchParams;
  const nextPath = safeNextPath(typeof next === "string" ? next : null);

  return (
    <div className="space-y-6">
      <AuthHeading title={t("authPage.signIn.title")} lead={t("authPage.signIn.lead")} />
      <SignInForm next={nextPath} />
      <p className="text-sm text-ink-soft">
        {t("authPage.signIn.noAccount")}{" "}
        <Link
          href={authHref("/register", nextPath)}
          className="font-semibold text-brand-strong underline-offset-4 hover:underline"
        >
          {t("site.account.signUp")}
        </Link>
      </p>
    </div>
  );
}
