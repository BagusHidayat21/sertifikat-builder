"use client";

import { RotateCw } from "lucide-react";
import { useEffect } from "react";
import { StatusMessage } from "@/components/site/StatusMessage";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";

/** Shared error boundary UI for App Router segments (displays `error.digest` when provided). */
export function SegmentErrorView({ error, retry }: { error: unknown; retry: () => void }) {
  const { t } = useLanguage();
  const digest =
    error && typeof error === "object" && "digest" in error && typeof error.digest === "string"
      ? error.digest
      : null;

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <StatusMessage
      code="500"
      variant="error"
      badge={t("status.error.badge")}
      title={t("status.error.title")}
      description={t("status.error.description")}
      homeLabel={t("status.goHome")}
      digest={digest}
      digestLabel={t("status.errorId")}
      links={[
        { href: "/", label: t("status.linkHome") },
        { href: "/search", label: t("status.linkVerify") },
        { href: "/dashboard", label: t("status.linkDashboard") },
        { href: "/faq", label: t("status.linkFaq") },
      ]}
    >
      <button
        type="button"
        onClick={retry}
        className={buttonStyles({ variant: "secondary", size: "sm" })}
      >
        <RotateCw aria-hidden="true" />
        {t("common.tryAgain")}
      </button>
    </StatusMessage>
  );
}
