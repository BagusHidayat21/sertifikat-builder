"use client";

import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/language";
import { isDashboardRole } from "@/features/auth";
import { cn } from "@/lib/utils";
import { buttonStyles } from "./button-styles";

interface AccountActionsProps {
  /** Stack the buttons full width (mobile menu) instead of side by side (header). */
  stacked?: boolean;
  /** Called when one of the links is followed, e.g. to close the mobile menu first. */
  onNavigate?: () => void;
}

/**
 * "Sign in" + "Try it free" for visitors, "Open dashboard" (or "Profile") once signed in.
 * The session lives in the browser, so the server always renders the visitor version first.
 */
export function AccountActions({ stacked = false, onNavigate }: AccountActionsProps) {
  const { t } = useLanguage();
  const { initialized, isAuthenticated, role } = useAuth();
  const layout = cn("flex gap-2", stacked ? "flex-col" : "items-center");
  const width = stacked ? "w-full" : undefined;

  if (initialized && isAuthenticated) {
    const toDashboard = isDashboardRole(role);
    return (
      <div className={layout}>
        <Link
          href={toDashboard ? "/tenants" : "/profile"}
          onClick={onNavigate}
          className={buttonStyles({ size: "sm", className: width })}
        >
          {t(toDashboard ? "site.account.dashboard" : "site.account.profile")}
        </Link>
      </div>
    );
  }

  return (
    <div className={layout}>
      <Link
        href="/masuk"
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
        href="/daftar"
        onClick={onNavigate}
        className={buttonStyles({ size: "sm", className: width })}
      >
        {t("site.account.signUp")}
      </Link>
    </div>
  );
}
