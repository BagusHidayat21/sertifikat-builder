"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useId } from "react";
import { inputStyles } from "@/components/site/Field";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { cn } from "@/lib/utils";

interface PreviewPagerProps {
  /** Position of the person shown among those issued, 0-based. */
  index: number;
  total: number;
  /** Their data row number in the Excel file or pasted rows (null for other sources). */
  record: number | null;
  onIndex: (index: number) => void;
}

/** Steps through the people being issued, like a mail merge's record navigator. */
export function PreviewPager({ index, total, record, onIndex }: PreviewPagerProps) {
  const { t } = useLanguage();
  const inputId = useId();
  const go = (next: number) => onIndex(Math.min(total - 1, Math.max(0, next)));

  function commit(value: string) {
    const position = Number(value);
    if (Number.isInteger(position) && position >= 1 && position <= total) go(position - 1);
  }

  const arrow = buttonStyles({ variant: "secondary", size: "icon" });
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm text-ink-soft">
      <button
        type="button"
        onClick={() => go(index - 1)}
        disabled={index === 0}
        aria-label={t("app.issue.review.previewPrev")}
        className={arrow}
      >
        <ChevronLeft aria-hidden="true" />
      </button>
      <label htmlFor={inputId}>{t("app.issue.review.previewPerson")}</label>
      <input
        key={index}
        id={inputId}
        type="number"
        inputMode="numeric"
        min={1}
        max={total}
        defaultValue={index + 1}
        onBlur={(event) => commit(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") commit(event.currentTarget.value);
        }}
        className={cn(inputStyles, "h-9 w-16 px-2 text-center text-sm font-semibold")}
      />
      <span>
        {t("app.issue.review.previewOf", { total })}
        {record !== null && ` · ${t("app.issue.review.previewRecord", { n: record })}`}
      </span>
      <button
        type="button"
        onClick={() => go(index + 1)}
        disabled={index >= total - 1}
        aria-label={t("app.issue.review.previewNext")}
        className={arrow}
      >
        <ChevronRight aria-hidden="true" />
      </button>
    </div>
  );
}
