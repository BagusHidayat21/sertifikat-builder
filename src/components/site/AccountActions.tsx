"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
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
  const layout = cn("flex", stacked ? "flex-col gap-2.5" : "items-center gap-1.5");
  const primaryPill = cn(
    "group rounded-full px-4 shadow-[0_1px_2px_rgb(var(--c-brand-strong)/0.28),inset_0_1px_0_rgb(255_255_255/0.2)]",
    stacked ? "h-11 w-full" : "h-9 text-[0.8125rem]",
  );

  if (initialized && isAuthenticated) {
    return (
      <div className={layout}>
        <Link
          href="/dashboard"
          onClick={onNavigate}
          className={buttonStyles({ size: "sm", className: primaryPill })}
        >
          <span>{t("site.account.dashboard")}</span>
          <ArrowUpRight
            aria-hidden="true"
            className="size-3.5 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
          />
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
          className: cn(
            "rounded-full",
            stacked ? "h-11 w-full" : "h-9 px-3.5 text-[0.8125rem] text-ink-soft hover:text-ink",
          ),
        })}
      >
        {t("site.account.signIn")}
      </Link>
      <Link
        href="/register"
        onClick={onNavigate}
        className={buttonStyles({ size: "sm", className: primaryPill })}
      >
        <span>{t("site.account.signUp")}</span>
        <ArrowUpRight
          aria-hidden="true"
          className="size-3.5 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
        />
      </Link>
    </div>
  );
}
