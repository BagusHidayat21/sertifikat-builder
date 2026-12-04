"use client";

import { AlertTriangle, Info } from "lucide-react";
import { useLanguage } from "@/contexts/language";
import type { RenderValues } from "@/lib/render/build-render-params";
import { formatDateString } from "@/lib/utils/certificate-formatters";
import type { IssueWizardState } from "../../../hooks/useIssueWizard";
import type { IssueAnswers } from "../../../issue-params";
import { fieldLabel } from "../../../issue-plan";
import { IssuePreview } from "./IssuePreview";
import { PreviewPager } from "./PreviewPager";
import { RowRangePicker } from "./RowRangePicker";

interface StepReviewProps {
  wizard: IssueWizardState;
  answers: IssueAnswers;
  values: RenderValues | null;
  /** Which of the people being issued the preview shows (0 = the first). */
  previewIndex: number;
  onPreviewIndex: (index: number) => void;
}

const PROBLEMS_SHOWN = 8;

/**
 * Step 4: what will happen, problems that block it, and each certificate as it will look,
 * stepped through one person at a time.
 */
export function StepReview({
  wizard,
  answers,
  values,
  previewIndex,
  onPreviewIndex,
}: StepReviewProps) {
  const { t } = useLanguage();
  const { problems, span, sheet } = wizard;
  // Only a run of the sheet's rows is issued: say which, so a wrong range is caught here.
  const partOfSheet = wizard.fromSheet && span && sheet && !wizard.range.all;
  const facts: Array<[string, string]> = [
    [t("app.issue.review.template"), wizard.template?.name ?? "–"],
    [t("app.issue.review.recipients"), t("app.issue.review.count", { count: wizard.count })],
    [t("app.issue.review.source"), t(`app.issue.source.${wizard.source}`)],
    ...(partOfSheet
      ? [
          [
            t("app.issue.range.title"),
            t("app.issue.review.rangeValue", {
              from: span.start,
              to: span.end,
              total: sheet.rows.length,
            }),
          ] as [string, string],
        ]
      : []),
    [
      t("app.issue.details.issueDate"),
      wizard.issueDateFrom && wizard.fromSheet
        ? t("app.issue.details.issueDateFromExcel", { field: fieldLabel(wizard.issueDateFrom) })
        : formatDateString(wizard.issueDate, wizard.dateFormat),
    ],
    [
      t("app.issue.details.expiry"),
      wizard.expiredDate
        ? formatDateString(wizard.expiredDate, wizard.dateFormat)
        : t("app.issue.details.validityNone"),
    ],
  ];

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
      <div className="space-y-4">
        <dl className="divide-y divide-line rounded-xl border border-line">
          {facts.map(([label, value]) => (
            <div
              key={label}
              className="flex items-center justify-between gap-4 px-4 py-2.5 text-sm"
            >
              <dt className="text-ink-soft">{label}</dt>
              <dd className="truncate text-right font-semibold text-ink">{value}</dd>
            </div>
          ))}
        </dl>

        {problems.length > 0 ? (
          <div role="alert" className="rounded-xl border border-danger/30 bg-danger/5 px-4 py-3">
            <p className="flex items-center gap-2 text-sm font-semibold text-danger">
              <AlertTriangle className="size-4" aria-hidden="true" />
              {t("app.issue.review.problems", { count: problems.length })}
            </p>
            <ul className="mt-2 space-y-1 text-sm text-ink">
              {problems.slice(0, PROBLEMS_SHOWN).map((problem, index) => (
                <li key={`${problem.row}-${index}`}>
                  <span className="font-semibold">
                    {t("app.issue.review.row", { row: problem.row })}
                  </span>{" "}
                  {t(`app.issue.review.problem.${problem.message}`, { field: problem.field ?? "" })}
                </li>
              ))}
            </ul>
            {problems.length > PROBLEMS_SHOWN && (
              <p className="mt-1.5 text-xs text-ink-soft">
                {t("app.issue.review.more", { count: problems.length - PROBLEMS_SHOWN })}
              </p>
            )}
            <p className="mt-2 text-xs text-ink-soft">
              {t(
                wizard.source === "paste"
                  ? "app.issue.review.fixPaste"
                  : "app.issue.review.fixExcel",
              )}
            </p>
          </div>
        ) : (
          <p className="flex items-start gap-2.5 rounded-xl bg-brand/5 px-4 py-3 text-sm text-ink">
            <Info className="mt-0.5 size-4 shrink-0 text-brand-strong" aria-hidden="true" />
            {t("app.issue.review.keepOpen")}
          </p>
        )}
      </div>

      <div className="space-y-3">
        {wizard.fromSheet && sheet && (
          <RowRangePicker
            sheet={sheet}
            pasted={wizard.source === "paste"}
            range={wizard.range}
            span={span}
            onRange={(next) => {
              wizard.setRange(next);
              onPreviewIndex(0);
            }}
          />
        )}
        {wizard.count > 1 && (
          <PreviewPager
            index={previewIndex}
            total={wizard.count}
            record={wizard.fromSheet && span ? span.start + previewIndex : null}
            onIndex={onPreviewIndex}
          />
        )}
        <IssuePreview
          answers={answers}
          values={values}
          revision={`${span?.start ?? 0}-${span?.end ?? 0}-${previewIndex}`}
        />
      </div>
    </div>
  );
}
