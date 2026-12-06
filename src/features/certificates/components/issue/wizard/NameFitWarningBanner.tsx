"use client";

import { AlertTriangle } from "lucide-react";
import { useLanguage } from "@/contexts/language";
import type { NameFitWarning } from "../../../hooks/useNameFitWarnings";

const MAX_SHOWN = 6;

interface NameFitWarningBannerProps {
  warnings: NameFitWarning[];
}

/** Warns before issuing when one or more names hit the minimum font size and will be ellipsized. */
export function NameFitWarningBanner({ warnings }: NameFitWarningBannerProps) {
  const { t } = useLanguage();
  if (warnings.length === 0) return null;

  return (
    <div role="status" className="rounded-xl border border-warning/30 bg-warning/10 px-4 py-3">
      <p className="flex items-center gap-2 text-sm font-semibold text-warning">
        <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
        {t("app.issue.nameTruncated.title", { count: warnings.length })}
      </p>
      <p className="mt-1 text-xs leading-relaxed text-ink-soft">
        {t("app.issue.nameTruncated.body")}
      </p>
      <ul className="mt-2 space-y-1 text-sm text-ink">
        {warnings.slice(0, MAX_SHOWN).map((item, idx) => (
          <li key={`${item.row ?? "p"}-${item.name}-${idx}`} className="truncate">
            {item.row !== null && (
              <span className="font-semibold">
                {t("app.issue.nameTruncated.itemRow", { row: item.row })}{" "}
              </span>
            )}
            <span>{item.name}</span>
            <span className="text-ink-soft"> → </span>
            <span className="font-medium text-ink">{item.truncatedText}</span>
          </li>
        ))}
      </ul>
      {warnings.length > MAX_SHOWN && (
        <p className="mt-1.5 text-xs text-ink-soft">
          {t("app.issue.review.more", { count: warnings.length - MAX_SHOWN })}
        </p>
      )}
    </div>
  );
}
