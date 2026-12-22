"use client";

import { AlertTriangle, Info } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useLanguage } from "@/contexts/language";
import type { RenderValues } from "@/lib/render/build-render-params";
import { formatDateString } from "@/lib/utils/certificate-formatters";
import { checkDuplicateCertificateNumbers } from "../../../actions/issuance";
import type { IssueWizardState } from "../../../hooks/useIssueWizard";
import { type NameFitCandidate, useNameFitWarnings } from "../../../hooks/useNameFitWarnings";
import type { IssueAnswers } from "../../../issue-params";
import { fieldLabel } from "../../../issue-plan";
import {
  findLongestPreviewTargets,
  summarizeColumnDistributions,
} from "../../../issue-preview-helpers";
import { formatRowSelection } from "../../../row-range";
import { DataDistributionCard } from "./DataDistributionCard";
import { IssuePreview } from "./IssuePreview";
import { NameFitWarningBanner } from "./NameFitWarningBanner";
import { PreviewPager } from "./PreviewPager";
import { RowRangePicker } from "./RowRangePicker";

interface StepReviewProps {
  slug: string;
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
  slug,
  wizard,
  answers,
  values,
  previewIndex,
  onPreviewIndex,
}: StepReviewProps) {
  const { t } = useLanguage();
  const { problems, span, sheet, selectedIndices, selection, selectionKey } = wizard;
  const [dupState, setDupState] = useState<{ key: string; items: string[] }>({
    key: "",
    items: [],
  });

  const sheetCertNumbers = useMemo(() => {
    const col = wizard.mapping.certificate_no;
    if (!wizard.fromSheet || !col) return [];
    return [
      ...new Set(wizard.sheetRows.map((row) => String(row[col] ?? "").trim()).filter(Boolean)),
    ];
  }, [wizard.fromSheet, wizard.mapping.certificate_no, wizard.sheetRows]);

  const numbersKey = `${slug}:${sheetCertNumbers.join(",")}`;
  useEffect(() => {
    if (sheetCertNumbers.length === 0) return;
    let cancelled = false;
    void checkDuplicateCertificateNumbers(slug, sheetCertNumbers).then((res) => {
      if (!cancelled && res.ok) setDupState({ key: numbersKey, items: res.duplicates });
    });
    return () => {
      cancelled = true;
    };
  }, [slug, numbersKey, sheetCertNumbers]);
  const duplicateNumbers =
    sheetCertNumbers.length > 0 && dupState.key === numbersKey ? dupState.items : [];
  // Only a subset of the sheet's rows is issued: say which, so a wrong choice is caught here.
  const isRangeSubset = wizard.fromSheet && wizard.range.mode === "range" && span && sheet;
  const isPickSubset = wizard.fromSheet && wizard.range.mode === "pick" && selectedIndices && sheet;

  const nameColumn = wizard.mapping.name;
  const reviewNameCandidates = useMemo<NameFitCandidate[]>(() => {
    if (wizard.fromSheet && nameColumn && selectedIndices) {
      return wizard.sheetRows.map((row, idx) => ({
        row: selectedIndices[idx] ?? idx + 1,
        name: String(row[nameColumn] ?? "").trim(),
      }));
    }
    return wizard.recipients.map((r) => ({ row: null, name: r.name }));
  }, [wizard.fromSheet, nameColumn, selectedIndices, wizard.sheetRows, wizard.recipients]);

  const nameWarnings = useNameFitWarnings(
    wizard.layout,
    Boolean(wizard.template?.is_dual_template),
    reviewNameCandidates,
  );

  const longestTargets = useMemo(
    () =>
      wizard.fromSheet
        ? findLongestPreviewTargets(
            wizard.sheetRows,
            wizard.mapping,
            wizard.fields,
            selectedIndices ?? undefined,
          )
        : [],
    [wizard.fromSheet, wizard.sheetRows, wizard.mapping, wizard.fields, selectedIndices],
  );

  const distributions = useMemo(
    () =>
      wizard.fromSheet
        ? summarizeColumnDistributions(wizard.sheetRows, wizard.mapping, wizard.fields)
        : [],
    [wizard.fromSheet, wizard.sheetRows, wizard.mapping, wizard.fields],
  );

  const facts: Array<[string, string]> = [
    [t("app.issue.review.template"), wizard.template?.name ?? "–"],
    ...(wizard.batchName.trim()
      ? [[t("app.batch.reviewLabel"), wizard.batchName.trim()] as [string, string]]
      : []),
    [t("app.issue.review.recipients"), t("app.issue.review.count", { count: wizard.count })],
    [t("app.issue.review.source"), t(`app.issue.source.${wizard.source}`)],
    ...(isRangeSubset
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
    ...(isPickSubset
      ? [
          [
            t("app.issue.range.title"),
            t("app.issue.review.pickValue", {
              picked: formatRowSelection(selectedIndices),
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
    ...(wizard.hasSignatures
      ? [
          [
            t("app.issue.review.signatures"),
            t(
              wizard.includeSignatures
                ? "app.issue.review.signaturesOn"
                : "app.issue.review.signaturesOff",
            ),
          ] as [string, string],
        ]
      : []),
  ];

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
      <div className="min-w-0 space-y-4">
        <dl className="divide-y divide-line rounded-xl border border-line">
          {facts.map(([label, value]) => (
            <div
              key={label}
              className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 px-4 py-2.5 text-sm"
            >
              <dt className="shrink-0 text-ink-soft">{label}</dt>
              <dd className="min-w-0 break-words text-right font-semibold text-ink">{value}</dd>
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
        <NameFitWarningBanner warnings={nameWarnings} />
        {duplicateNumbers.length > 0 && (
          <div role="alert" className="rounded-xl border border-danger/30 bg-danger/5 px-4 py-3">
            <p className="flex items-center gap-2 text-sm font-semibold text-danger">
              <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
              {t("app.issue.review.duplicateNumbersTitle", { count: duplicateNumbers.length })}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-ink">
              {t("app.issue.review.duplicateNumbersBody", {
                sample: duplicateNumbers.slice(0, 5).join(", "),
              })}
              {duplicateNumbers.length > 5 &&
                ` ${t("app.issue.review.more", { count: duplicateNumbers.length - 5 })}`}
            </p>
          </div>
        )}
        <DataDistributionCard distributions={distributions} />
      </div>

      <div className="min-w-0 space-y-3">
        {wizard.fromSheet && sheet && (
          <RowRangePicker
            sheet={sheet}
            mapping={wizard.mapping}
            pasted={wizard.source === "paste"}
            range={wizard.range}
            span={span}
            selection={selection}
            onRange={(next) => {
              wizard.setRange(next);
              onPreviewIndex(0);
            }}
            onJumpToRecord={(recordNumber) => {
              const targetIdx = selectedIndices?.indexOf(recordNumber) ?? -1;
              if (targetIdx >= 0) onPreviewIndex(targetIdx);
            }}
          />
        )}
        {wizard.count > 1 && (
          <PreviewPager
            index={previewIndex}
            total={wizard.count}
            record={
              wizard.fromSheet && selectedIndices ? (selectedIndices[previewIndex] ?? null) : null
            }
            onIndex={onPreviewIndex}
          />
        )}
        {longestTargets.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="font-medium text-ink-soft">{t("app.issue.review.longestLabel")}</span>
            {longestTargets.map((target) => {
              const active = previewIndex === target.index;
              return (
                <button
                  key={`${target.fieldId}-${target.index}`}
                  type="button"
                  onClick={() => onPreviewIndex(target.index)}
                  className={
                    active
                      ? "rounded-full border border-brand bg-brand/10 px-2.5 py-0.5 font-semibold text-brand-strong"
                      : "rounded-full border border-line bg-paper px-2.5 py-0.5 font-medium text-ink-soft transition-colors hover:border-brand/50 hover:text-ink"
                  }
                >
                  {t("app.issue.review.longestChip", {
                    field: target.label,
                    row: String(target.recordNumber ?? target.index + 1),
                  })}
                </button>
              );
            })}
          </div>
        )}
        {wizard.hasSignatures && (
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-line bg-paper px-4 py-2.5 text-sm">
            <span className="font-semibold text-ink">
              {t("app.issue.details.includeSignatures")}
            </span>
            <input
              type="checkbox"
              checked={wizard.includeSignatures}
              onChange={(e) => wizard.setIncludeSignatures(e.target.checked)}
              className="size-4 shrink-0 accent-brand"
            />
          </label>
        )}
        <IssuePreview
          answers={answers}
          values={values}
          revision={`${selectionKey}-${previewIndex}-${wizard.includeSignatures ? "sig1" : "sig0"}`}
        />
      </div>
    </div>
  );
}
