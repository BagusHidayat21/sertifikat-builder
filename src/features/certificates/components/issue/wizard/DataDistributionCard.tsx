"use client";

import { ChevronDown } from "lucide-react";
import { useLanguage } from "@/contexts/language";
import type { ColumnDistribution } from "../../../issue-preview-helpers";

/**
 * Collapsible breakdown of distinct categorical values in the sheet so schema imbalances or typos
 * (e.g. missing assessor title or wrong scheme count) stand out before issuing.
 */
export function DataDistributionCard({
  distributions,
}: {
  distributions: readonly ColumnDistribution[];
}) {
  const { t } = useLanguage();
  if (distributions.length === 0) return null;

  return (
    <details
      open
      className="group rounded-xl border border-line bg-paper text-sm [&_summary::-webkit-details-marker]:hidden"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-2.5 font-semibold text-ink hover:bg-surface/50">
        <span>{t("app.issue.review.distributionTitle")}</span>
        <ChevronDown
          aria-hidden="true"
          className="size-4 shrink-0 text-ink-soft transition-transform group-open:rotate-180 motion-reduce:transition-none"
        />
      </summary>
      <div className="space-y-3 border-t border-line px-4 py-3">
        <p className="text-xs text-ink-soft">{t("app.issue.review.distributionHint")}</p>
        <div className="space-y-2.5">
          {distributions.map((group) => (
            <div key={group.fieldId} className="space-y-1">
              <p className="text-xs font-semibold text-ink-soft">{group.label}</p>
              <ul className="space-y-1">
                {group.items.map((item) => (
                  <li
                    key={item.value}
                    className="flex items-baseline justify-between gap-3 text-xs text-ink"
                  >
                    <span className="min-w-0 break-words">{item.value}</span>
                    <span className="shrink-0 rounded-full bg-brand/10 px-2 py-0.5 font-semibold tabular-nums text-brand-strong">
                      {item.count}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </details>
  );
}
