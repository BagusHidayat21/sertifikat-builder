"use client";

import Link from "next/link";
import { Loader2 } from "lucide-react";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { useInviteAcceptance } from "../hooks/useInviteAcceptance";
import { authHref } from "../redirects";
import { AuthHeading } from "./AuthHeading";
import { FormAlert } from "./FormAlert";

interface InviteAcceptanceProps {
  token: string;
}

/** /invite/[token]: join an organization, after signing in if needed. */
export function InviteAcceptance({ token }: InviteAcceptanceProps) {
  const { t } = useLanguage();
  const { state } = useInviteAcceptance(token);
  const here = `/invite/${encodeURIComponent(token)}`;

  if (state === "signedOut") {
    return (
      <div className="space-y-8">
        <AuthHeading title={t("authPage.invite.title")} lead={t("authPage.invite.signedOut")} />
        <div className="space-y-3">
          <Link href={authHref("/login", here)} className={buttonStyles({ className: "w-full" })}>
            {t("site.account.signIn")}
          </Link>
          <Link
            href={authHref("/register", here)}
            className={buttonStyles({ variant: "secondary", className: "w-full" })}
          >
            {t("authPage.invite.createAccount")}
          </Link>
        </div>
      </div>
    );
  }

  if (state === "invalid" || state === "failed") {
    return (
      <div className="space-y-8">
        <AuthHeading title={t("authPage.invite.title")} />
        <FormAlert tone="error">
          {state === "invalid" ? t("authPage.invite.invalid") : t("authPage.invite.failed")}
        </FormAlert>
        <Link href="/" className={buttonStyles({ variant: "secondary", className: "w-full" })}>
          {t("authPage.backHome")}
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <AuthHeading title={t("authPage.invite.title")} />
      <p role="status" className="flex items-center gap-3 text-ink-soft">
        <Loader2
          className="size-4 animate-spin text-brand-strong motion-reduce:animate-none"
          aria-hidden="true"
        />
        {state === "joining" ? t("authPage.invite.joining") : t("authPage.checking")}
      </p>
    </div>
  );
}
