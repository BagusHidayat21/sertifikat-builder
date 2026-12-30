import { LogIn, UserPlus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { getT } from "@/contexts/language/server";
import { AuthHeading, SignUpForm, authHref, safeNextPath } from "@/features/auth";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("authPage.signUp.metaTitle") };
}

export default async function SignUpPage({ searchParams }: PageProps<"/register">) {
  const t = await getT();
  const { next } = await searchParams;
  const nextPath = safeNextPath(typeof next === "string" ? next : null);

  return (
    <div className="space-y-6">
      <div className="flex justify-center">
        <div
          role="tablist"
          aria-label={t("site.account.signUp")}
          className="inline-flex items-center gap-0.5 rounded-xl bg-surface/90 p-1"
        >
          <Link
            role="tab"
            aria-selected="false"
            href={authHref("/login", nextPath)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-3.5 text-xs font-medium text-ink-soft transition-colors hover:text-brand-strong"
          >
            <LogIn className="size-3.5" aria-hidden="true" />
            <span>{t("site.account.signIn")}</span>
          </Link>
          <span
            role="tab"
            aria-selected="true"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-paper px-3.5 text-xs font-semibold text-brand shadow-[0_1px_3px_rgb(var(--c-brand)/0.14)] ring-1 ring-brand/15"
          >
            <UserPlus className="size-3.5" aria-hidden="true" />
            <span>{t("site.account.signUp")}</span>
          </span>
        </div>
      </div>

      <AuthHeading title={t("authPage.signUp.title")} lead={t("authPage.signUp.lead")} />
      <SignUpForm next={nextPath} />

      <p className="pt-1 text-center text-sm text-ink-soft">
        {t("authPage.signUp.haveAccount")}{" "}
        <Link
          href={authHref("/login", nextPath)}
          className="font-semibold text-brand-strong underline-offset-4 transition-colors hover:underline"
        >
          {t("site.account.signIn")}
        </Link>
      </p>
    </div>
  );
}
