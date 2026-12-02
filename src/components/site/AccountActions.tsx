"use client";

import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/language";
import { cn } from "@/lib/utils";
import { buttonStyles } from "./button-styles";

const DASHBOARD_ROLES = new Set(["owner", "manager", "staff"]);

interface AccountActionsProps {
  /** Stack the buttons full width (mobile menu) instead of side by side (header). */
  stacked?: boolean;
  /** Called before the sign-in form opens, e.g. to close the mobile menu first. */
  onOpenForm?: () => void;
}

/**
 * "Sign in" + "Try it free" for visitors, "Open dashboard" (or "Profile") once signed in.
 * The session lives in the browser, so the server always renders the visitor version first.
 */
export function AccountActions({ stacked = false, onOpenForm }: AccountActionsProps) {
  const { t } = useLanguage();
  const { initialized, isAuthenticated, role, openAuthDialog } = useAuth();
  const layout = cn("flex gap-2", stacked ? "flex-col" : "items-center");
  const width = stacked ? "w-full" : undefined;
  const openForm = (mode: "login" | "register") => {
    onOpenForm?.();
    openAuthDialog(mode);
  };

  if (initialized && isAuthenticated) {
    const toDashboard = role !== null && DASHBOARD_ROLES.has(role);
    return (
      <div className={layout}>
        <Link
          href={toDashboard ? "/tenants" : "/profile"}
          className={buttonStyles({ size: "sm", className: width })}
        >
          {t(toDashboard ? "site.account.dashboard" : "site.account.profile")}
        </Link>
      </div>
    );
  }

  return (
    <div className={layout}>
      <button
        type="button"
        onClick={() => openForm("login")}
        className={buttonStyles({
          variant: stacked ? "secondary" : "ghost",
          size: "sm",
          className: width,
        })}
      >
        {t("site.account.signIn")}
      </button>
      <button
        type="button"
        onClick={() => openForm("register")}
        className={buttonStyles({ size: "sm", className: width })}
      >
        {t("site.account.signUp")}
      </button>
    </div>
  );
}
