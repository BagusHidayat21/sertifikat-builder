"use client";

import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/language";
import { cn } from "@/lib/utils";
import { buttonStyles } from "./button-styles";

interface AccountActionsProps {
  /** Stack the buttons full width (mobile menu) instead of side by side (header). */
  stacked?: boolean;
  /** Called when one of the links is followed, e.g. to close the mobile menu first. */
  onNavigate?: () => void;
}

/**
 * "Sign in" + "Try it free" for visitors, "Open dashboard" once signed in.
 * The public pages are rendered without reading the session (so they stay cacheable), and the
 * signed-in version replaces the visitor version in the browser.
 */
export function AccountActions({ stacked = false, onNavigate }: AccountActionsProps) {
  const { t } = useLanguage();
  const { initialized, isAuthenticated } = useAuth();
  const layout = cn("flex gap-2", stacked ? "flex-col" : "items-center");
  const width = stacked ? "w-full" : undefined;

  if (initialized && isAuthenticated) {
    return (
      <div className={layout}>
        <Link
          href="/dashboard"
          onClick={onNavigate}
          className={buttonStyles({ size: "sm", className: width })}
        >
          {t("site.account.dashboard")}
        </Link>
      </div>
    );
  }

  return (
    <div className={layout}>
      <Link
        href="/login"
        onClick={onNavigate}
        className={buttonStyles({
          variant: stacked ? "secondary" : "ghost",
          size: "sm",
          className: width,
        })}
      >
        {t("site.account.signIn")}
      </Link>
      <Link
        href="/register"
        onClick={onNavigate}
        className={buttonStyles({ size: "sm", className: width })}
      >
        {t("site.account.signUp")}
      </Link>
    </div>
  );
}
