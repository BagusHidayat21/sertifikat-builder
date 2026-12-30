"use client";

import Image from "next/image";
import type { Route } from "next";
import Link from "next/link";
import { Check, FileImage, LayoutTemplate } from "lucide-react";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { cn } from "@/lib/utils";
import type { IssueTemplateOption } from "./types";

interface StepTemplateProps {
  templates: IssueTemplateOption[];
  value: string;
  onChange: (id: string) => void;
  /** Advance immediately when clicking an already-selected template card. */
  onAdvance: () => void;
  templatesHref: Route;
}

/** Step 1: bold, orientation-aware cards per ready template. */
export function StepTemplate({
  templates,
  value,
  onChange,
  onAdvance,
  templatesHref,
}: StepTemplateProps) {
  const { t } = useLanguage();

  if (templates.length === 0) {
    return (
      <div className="grid place-items-center gap-3 rounded-2xl border border-dashed border-line px-6 py-12 text-center">
        <LayoutTemplate className="size-6 text-ink-soft" aria-hidden="true" />
        <p className="font-semibold text-ink">{t("app.issue.template.emptyTitle")}</p>
        <p className="max-w-sm text-sm text-ink-soft">{t("app.issue.noTemplate")}</p>
        <Link href={templatesHref} className={buttonStyles({ variant: "secondary", size: "sm" })}>
          {t("app.issue.finishTemplate")}
        </Link>
      </div>
    );
  }

  return (
    <fieldset>
      <legend className="sr-only">{t("app.issue.template.lead")}</legend>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {templates.map(({ id, name, category, image, dual }) => {
          const checked = id === value;
          return (
            <label
              key={id}
              onClick={(event) => {
                // Re-clicking the already-selected card advances immediately without losing wizard state.
                if (checked && (event.target as HTMLElement).tagName !== "INPUT") {
                  event.preventDefault();
                  onAdvance();
                }
              }}
              className={cn(
                "group relative flex min-w-0 cursor-pointer flex-col overflow-hidden rounded-2xl border-2 bg-paper transition-all duration-200",
                "has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand",
                checked
                  ? "border-brand bg-brand/[0.03] shadow-[0_18px_38px_-20px_rgb(14_42_71/0.45)] ring-4 ring-brand/15"
                  : "border-line hover:-translate-y-0.5 hover:border-ink/30 hover:shadow-[0_14px_30px_-20px_rgb(14_42_71/0.35)]",
              )}
            >
              <input
                type="radio"
                name="template"
                value={id}
                checked={checked}
                onChange={() => onChange(id)}
                className="sr-only"
              />
              <span
                className={cn(
                  "relative flex aspect-[4/3] items-center justify-center overflow-hidden px-5 py-4 transition-colors",
                  checked ? "bg-brand/[0.06]" : "bg-surface",
                )}
              >
                {image ? (
                  <Image
                    src={image}
                    alt=""
                    width={0}
                    height={0}
                    sizes="(min-width: 1280px) 22rem, (min-width: 640px) 46vw, 92vw"
                    unoptimized
                    className="h-auto max-h-full w-auto max-w-full rounded-[5px] border border-line bg-paper object-contain shadow-[0_10px_24px_-10px_rgb(14_42_71/0.28)] transition-transform duration-300 motion-safe:group-hover:scale-[1.03]"
                  />
                ) : (
                  <span className="grid aspect-[4/3] w-28 place-items-center rounded-[5px] border border-line bg-paper shadow-sm">
                    <FileImage className="size-6 text-ink-soft" aria-hidden="true" />
                  </span>
                )}
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute right-2.5 top-2.5 z-10 grid size-6 place-items-center rounded-full border-2 shadow-sm transition-all",
                    checked
                      ? "border-brand-strong bg-brand-strong text-brand-on"
                      : "border-line bg-paper/95 text-transparent group-hover:border-brand/60",
                  )}
                >
                  <Check className="size-3.5" strokeWidth={3} />
                </span>
              </span>
              <span
                className={cn(
                  "flex flex-1 flex-col justify-center gap-1 border-t px-4 py-3 transition-colors",
                  checked ? "border-brand/25 bg-paper" : "border-line bg-paper",
                )}
              >
                <span className="block truncate text-sm font-bold text-ink">{name}</span>
                {(category || dual) && (
                  <span className="flex items-center gap-2">
                    {category && (
                      <span className="min-w-0 truncate text-xs font-medium text-ink-soft">
                        {category}
                      </span>
                    )}
                    {dual && (
                      <span className="ml-auto shrink-0 rounded-full border border-line bg-surface px-2 py-0.5 text-[0.6875rem] font-semibold text-ink-soft">
                        {t("app.templates.dualBadge")}
                      </span>
                    )}
                  </span>
                )}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
