"use client";

import { useEffect } from "react";
import { StatusMessage } from "@/components/site/StatusMessage";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";

export default function SiteError({ error, retry }: { error: unknown; retry: () => void }) {
  const { t } = useLanguage();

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
      <button type="button" onClick={retry} className={buttonStyles({ variant: "secondary" })}>
        {t("common.tryAgain")}
      </button>
    </StatusMessage>
  );
}
