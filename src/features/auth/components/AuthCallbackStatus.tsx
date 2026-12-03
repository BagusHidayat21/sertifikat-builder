"use client";

import Link from "next/link";
import { Loader2 } from "lucide-react";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { useAuthCallback } from "../hooks/useAuthCallback";
import { AuthHeading } from "./AuthHeading";

/** What /auth/callback shows while it finishes signing in, or when the link did not work. */
export function AuthCallbackStatus() {
  const { t } = useLanguage();
  const { failed } = useAuthCallback();

  if (failed) {
    return (
      <div className="space-y-6">
        <AuthHeading
          title={t("authPage.callback.failedTitle")}
          lead={t("authPage.callback.failedBody")}
        />
        <Link href="/masuk" className={buttonStyles({ className: "w-full" })}>
          {t("authPage.backToSignIn")}
        </Link>
      </div>
    );
  }

  return (
    <div role="status" className="flex items-center gap-3 text-lg text-ink">
      <Loader2
        className="size-5 animate-spin text-brand-strong motion-reduce:animate-none"
        aria-hidden="true"
      />
      {t("authPage.callback.working")}
    </div>
  );
}
