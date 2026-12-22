"use client";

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
      title={t("status.error.title")}
      description={t("status.error.description")}
      homeLabel={t("status.goHome")}
    >
      <div className="flex flex-col items-center gap-3">
        <button type="button" onClick={retry} className={buttonStyles({ variant: "secondary" })}>
          {t("common.tryAgain")}
        </button>
        {digest && <p className="font-mono text-xs text-ink-soft">{digest}</p>}
      </div>
    </StatusMessage>
  );
}
