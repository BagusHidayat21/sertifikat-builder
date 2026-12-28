"use client";

import type { Route } from "next";
import Link from "next/link";
import { ArrowLeft, Home, LayoutDashboard, RotateCw } from "lucide-react";
import { useEffect } from "react";
import { StatusFrame } from "@/components/site/StatusFrame";
import { StatusMessage } from "@/components/site/StatusMessage";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { cn } from "@/lib/utils";

interface SegmentErrorViewProps {
  error: unknown;
  retry: () => void;
  layout?: "standalone" | "embedded" | "compact";
  primaryHref?: Route;
  primaryLabelKey?: "status.goHome" | "status.goDashboard";
}

/** Shared error boundary UI for App Router segments (displays `error.digest` when provided). */
export function SegmentErrorView({
  error,
  retry,
  layout = "embedded",
  primaryHref = "/",
  primaryLabelKey = "status.goHome",
}: SegmentErrorViewProps) {
  const { t } = useLanguage();
  const digest =
    error && typeof error === "object" && "digest" in error && typeof error.digest === "string"
      ? error.digest
      : null;

  useEffect(() => {
    console.error(error);
  }, [error]);

  const actions = (
    <>
      <button
        type="button"
        onClick={retry}
        className={cn(buttonStyles({ variant: "primary", size: "md" }), "w-full sm:w-auto")}
      >
        <RotateCw aria-hidden="true" />
        {t("common.tryAgain")}
      </button>
      <Link
        href={primaryHref}
        className={cn(buttonStyles({ variant: "secondary", size: "md" }), "w-full sm:w-auto")}
      >
        {primaryHref === "/dashboard" ? (
          <LayoutDashboard aria-hidden="true" />
        ) : (
          <Home aria-hidden="true" />
        )}
        {t(primaryLabelKey)}
      </Link>
      {layout !== "compact" && (
        <button
          type="button"
          onClick={() => window.history.back()}
          className={cn(buttonStyles({ variant: "ghost", size: "md" }), "w-full sm:w-auto")}
        >
          <ArrowLeft aria-hidden="true" />
          {t("status.goBack")}
        </button>
      )}
    </>
  );

  const message = (
    <StatusMessage
      code="500"
      variant="error"
      layout={layout}
      badge={t("status.error.badge")}
      title={t("status.error.title")}
      description={t("status.error.description")}
      actions={actions}
      digest={digest}
      digestLabel={t("status.errorId")}
      guidanceTitle={t("status.guidanceTitle")}
      hints={[
        t("status.error.hintRetry"),
        t("status.error.hintNavigate"),
        t("status.error.hintDigest"),
      ]}
      quickLinksLabel={t("status.quickLinksLabel")}
      links={
        layout === "compact"
          ? undefined
          : [
              { href: "/", label: t("status.linkHome"), icon: "home" },
              { href: "/dashboard", label: t("status.linkDashboard"), icon: "dashboard" },
              { href: "/search", label: t("status.linkVerify"), icon: "verify" },
              { href: "/faq", label: t("status.linkFaq"), icon: "faq" },
            ]
      }
    />
  );

  if (layout === "standalone") {
    return (
      <StatusFrame
        logoHref="/dashboard"
        logoLabel={t("app.logoLabel")}
        topAction={{ href: "/dashboard", label: t("status.linkDashboard") }}
        footerText={t("status.footerCopyright", { year: new Date().getFullYear() })}
      >
        {message}
      </StatusFrame>
    );
  }

  return message;
}
