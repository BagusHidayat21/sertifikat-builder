"use client";

import { useState } from "react";
import { buttonStyles } from "@/components/site/button-styles";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/language";

/**
 * "Continue with Google". Google sends the person back to /auth/callback, which returns them to
 * the current page (with its ?next=), and the page moves on from there.
 */
export function GoogleButton() {
  const { t } = useLanguage();
  const { signInWithOAuth } = useAuth();
  const [busy, setBusy] = useState(false);

  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => {
        setBusy(true);
        signInWithOAuth("google").catch(() => setBusy(false));
      }}
      className={buttonStyles({ variant: "secondary", className: "w-full" })}
    >
      {/* Google's "G" in its brand colours, as Google's sign-in guidelines ask. */}
      <svg viewBox="0 0 24 24" className="size-[18px]" aria-hidden="true" focusable="false">
        <path
          fill="#4285F4"
          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z"
        />
        <path
          fill="#34A853"
          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"
        />
        <path
          fill="#FBBC05"
          d="M5.84 14.1A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.44.34-2.1V7.06H2.18A11 11 0 0 0 1 12c0 1.77.43 3.45 1.18 4.94l3.66-2.84Z"
        />
        <path
          fill="#EA4335"
          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A10.96 10.96 0 0 0 12 1 11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.3 9.14 5.38 12 5.38Z"
        />
      </svg>
      {t("authPage.google")}
    </button>
  );
}

/** "or" between the Google button and the email form. */
export function OrDivider() {
  const { t } = useLanguage();
  return (
    <div className="flex items-center gap-3 text-sm text-ink-soft" role="separator">
      <span className="h-px flex-1 bg-line" aria-hidden="true" />
      {t("authPage.or")}
      <span className="h-px flex-1 bg-line" aria-hidden="true" />
    </div>
  );
}
