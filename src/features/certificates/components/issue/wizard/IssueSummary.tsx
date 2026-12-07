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
        <div className="relative grid aspect-[4/3] place-items-center bg-surface">
          {option?.image ? (
            <Image
              src={option.image}
              alt=""
              fill
              sizes="19rem"
              unoptimized
              className="object-contain p-3"
            />
          ) : (
            <FileImage className="size-6 text-ink-soft" aria-hidden="true" />
          )}
        </div>
        <p className="truncate border-t border-line px-3.5 py-2.5 text-sm font-semibold text-ink">
          {option?.name ?? t("app.issue.summary.noTemplate")}
        </p>
      </div>

      <dl className="space-y-3 text-sm">
        <div className="flex items-center justify-between gap-3">
          <dt className="flex items-center gap-2 text-ink-soft">
            <Users className="size-4" aria-hidden="true" />
            {t("app.issue.review.recipients")}
          </dt>
          <dd className="font-semibold text-ink">{wizard.count}</dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="flex items-center gap-2 text-ink-soft">
            <CalendarDays className="size-4" aria-hidden="true" />
            {t("app.issue.details.issueDate")}
          </dt>
          <dd className="min-w-0 break-words text-right font-semibold text-ink">
            {wizard.issueDateFrom && wizard.fromSheet
              ? t("app.issue.details.issueDateFromExcel", {
                  field: fieldLabel(wizard.issueDateFrom),
                })
              : formatDateString(wizard.issueDate, wizard.dateFormat)}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="flex items-center gap-2 text-ink-soft">
            <CalendarDays className="size-4 shrink-0" aria-hidden="true" />
            {t("app.issue.details.expiry")}
          </dt>
          <dd className="min-w-0 break-words text-right font-semibold text-ink">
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
