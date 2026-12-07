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
  templatesHref: Route;
}

/** Step 1: one card per ready template, with its real design as the picture. */
export function StepTemplate({ templates, value, onChange, templatesHref }: StepTemplateProps) {
  const { t } = useLanguage();

  if (templates.length === 0) {
    return (
      <div className="grid place-items-center gap-3 rounded-xl border border-dashed border-line px-6 py-12 text-center">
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
      <legend className="text-sm text-ink-soft">{t("app.issue.template.lead")}</legend>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {templates.map(({ id, name, category, image, dual }) => {
          const checked = id === value;
          return (
            <label
              key={id}
              className={cn(
                "group relative min-w-0 cursor-pointer overflow-hidden rounded-xl border bg-paper transition-colors",
                "has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand",
                checked ? "border-brand ring-1 ring-brand" : "border-line hover:border-ink/30",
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
              <span className="relative grid aspect-[4/3] place-items-center bg-surface p-3">
                {image ? (
                  <Image
                    src={image}
                    alt=""
                    fill
                    sizes="(min-width: 1280px) 20rem, (min-width: 640px) 45vw, 90vw"
                    unoptimized
                    className="object-contain p-3"
                  />
                ) : (
                  <FileImage className="size-6 text-ink-soft" aria-hidden="true" />
                )}
                {checked && (
                  <span className="absolute right-2.5 top-2.5 grid size-6 place-items-center rounded-full bg-brand-strong text-brand-on">
                    <Check className="size-3.5" aria-hidden="true" />
                  </span>
                )}
              </span>
              <span className="flex items-start justify-between gap-2 border-t border-line px-3.5 py-3">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-ink">{name}</span>
                  <span className="block truncate text-xs text-ink-soft">{category}</span>
                </span>
                {dual && (
                  <span className="shrink-0 rounded-full border border-line px-2 py-0.5 text-[0.6875rem] font-medium text-ink-soft">
                    {t("app.templates.dualBadge")}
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
