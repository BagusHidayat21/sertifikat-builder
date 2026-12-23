import type { Metadata } from "next";
import Link from "next/link";
import { getT } from "@/contexts/language/server";
import { AuthHeading, SignUpForm, authHref, safeNextPath } from "@/features/auth";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("authPage.signUp.metaTitle"), description: t("authPage.signUp.lead") };
}

export default async function SignUpPage({ searchParams }: PageProps<"/register">) {
  const t = await getT();
  const { next } = await searchParams;
  const nextPath = safeNextPath(typeof next === "string" ? next : null);

  return (
    <div className="space-y-6">
      <AuthHeading title={t("authPage.signUp.title")} lead={t("authPage.signUp.lead")} />
      <SignUpForm next={nextPath} />
      <p className="text-sm text-ink-soft">
        {t("authPage.signUp.haveAccount")}{" "}
        <Link
          href={authHref("/login", nextPath)}
          className="font-semibold text-brand-strong underline-offset-4 hover:underline"
        >
          {t("site.account.signIn")}
        </Link>
      </p>
    </div>
  );
}
