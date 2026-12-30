"use client";

import Image from "next/image";
import { CalendarDays, FileImage, Users } from "lucide-react";
import { useLanguage } from "@/contexts/language";
import { formatDateString } from "@/lib/utils/certificate-formatters";
import type { IssueWizardState } from "../../../hooks/useIssueWizard";
import { fieldLabel } from "../../../issue-plan";
import type { IssueTemplateOption } from "./types";

/** The running summary beside the steps: what has been chosen so far. Sticky from `xl` up. */
export function IssueSummary({
  wizard,
  options,
}: {
  wizard: IssueWizardState;
  options: IssueTemplateOption[];
}) {
  const { t } = useLanguage();
  const option = options.find((o) => o.id === wizard.templateId);

  return (
    <aside
      aria-label={t("app.issue.summary.title")}
      className="min-w-0 space-y-4 rounded-2xl border border-line bg-paper p-4 sm:p-5 xl:sticky xl:top-20"
    >
      <h2 className="text-[0.9375rem] font-semibold text-ink">{t("app.issue.summary.title")}</h2>

      <div className="overflow-hidden rounded-xl border border-line">
        <div className="flex aspect-[4/3] items-center justify-center bg-surface p-3">
          {option?.image ? (
            <Image
              src={option.image}
              alt=""
              width={0}
              height={0}
              sizes="19rem"
              unoptimized
              className="h-auto max-h-full w-auto max-w-full rounded-[4px] border border-line bg-paper object-contain shadow-[0_6px_16px_-6px_rgb(14_42_71/0.22)]"
            />
          ) : (
            <FileImage className="size-6 text-ink-soft" aria-hidden="true" />
          )}
        </div>
        <p className="truncate border-t border-line px-3.5 py-2.5 text-sm font-semibold text-ink">
          {option?.name ?? t("app.issue.summary.noTemplate")}
        </p>
      </div>

      <dl className="space-y-2.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <dt className="flex shrink-0 items-center gap-1.5 whitespace-nowrap text-ink-soft">
            <Users className="size-3.5 shrink-0" aria-hidden="true" />
            {t("app.issue.review.recipients")}
          </dt>
          <dd className="font-semibold tabular-nums text-ink">{wizard.count}</dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="flex shrink-0 items-center gap-1.5 whitespace-nowrap text-ink-soft">
            <CalendarDays className="size-3.5 shrink-0" aria-hidden="true" />
            {t("app.issue.details.issueDate")}
          </dt>
          <dd className="min-w-0 truncate text-right font-semibold tabular-nums text-ink">
            {wizard.issueDateFrom && wizard.fromSheet
              ? t("app.issue.details.issueDateFromExcel", {
                  field: fieldLabel(wizard.issueDateFrom),
                })
              : formatDateString(wizard.issueDate, wizard.dateFormat)}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="flex shrink-0 items-center gap-1.5 whitespace-nowrap text-ink-soft">
            <CalendarDays className="size-3.5 shrink-0" aria-hidden="true" />
            {t("app.issue.details.expiry")}
          </dt>
          <dd className="min-w-0 truncate text-right font-semibold tabular-nums text-ink">
            {wizard.expiredDate
              ? formatDateString(wizard.expiredDate, wizard.dateFormat)
              : t("app.issue.details.validityNone")}
          </dd>
        </div>
      </dl>

      <p className="border-t border-line pt-4 text-xs leading-relaxed text-ink-soft">
        {t("app.issue.howNote")}
      </p>
    </aside>
  );
}
