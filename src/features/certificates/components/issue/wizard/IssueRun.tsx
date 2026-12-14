"use client";

import type { Route } from "next";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, FileBadge, Loader2, RotateCcw } from "lucide-react";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import type { IssueRunState } from "../../../hooks/useIssueRun";

interface IssueRunProps {
  state: Exclude<IssueRunState, { phase: "idle" }>;
  certificatesHref: Route;
  /** The issue page (history and templates), where "issue more" goes back to. */
  issueHref: Route;
  /** Number of failed rows that can be retried without re-issuing succeeded ones. */
  retryableCount?: number;
  onRetryFailed?: () => void;
}

/** Progress while certificates are drawn and saved, then what happened. */
export function IssueRun({
  state,
  certificatesHref,
  issueHref,
  retryableCount = 0,
  onRetryFailed,
}: IssueRunProps) {
  const { t } = useLanguage();

  if (state.phase === "running") {
    const percent = state.total > 0 ? Math.round((state.done / state.total) * 100) : 0;
    return (
      <div className="mx-auto max-w-lg space-y-5 px-5 py-14 text-center">
        <Loader2
          className="mx-auto size-8 animate-spin text-brand-strong motion-reduce:animate-none"
          aria-hidden="true"
        />
        <div>
          <p className="text-lg font-bold text-ink">{t("app.issue.run.title")}</p>
          <p className="mt-1 text-sm text-ink-soft" aria-live="polite">
            {t("app.issue.run.progress", { done: state.done, total: state.total })}
          </p>
        </div>
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={state.total}
          aria-valuenow={state.done}
          aria-label={t("app.issue.run.title")}
          className="h-2.5 overflow-hidden rounded-full bg-surface"
        >
          <div
            className="h-full rounded-full bg-brand-strong transition-[width] duration-300 motion-reduce:transition-none"
            style={{ width: `${percent}%` }}
          />
        </div>
        <p className="text-sm text-ink-soft">{t("app.issue.run.keepOpen")}</p>
      </div>
    );
  }

  const { summary } = state;
  const failed = summary.total - summary.generated;
  const allGood = !summary.error && summary.problems.length === 0 && failed === 0;
  const Icon = allGood ? CheckCircle2 : AlertTriangle;

  return (
    <div className="mx-auto max-w-xl space-y-5 px-5 py-12">
      <div className="text-center">
        <Icon
          className={`mx-auto size-10 ${allGood ? "text-verified" : "text-warning"}`}
          aria-hidden="true"
        />
        <p className="mt-3 text-lg font-bold text-ink" role="status">
          {summary.generated > 0
            ? t("app.issue.run.done", { count: summary.generated, total: summary.total })
            : t("app.issue.run.none")}
        </p>
        {allGood && <p className="mt-1 text-sm text-ink-soft">{t("app.issue.run.doneLead")}</p>}
      </div>

      {(summary.error || summary.problems.length > 0 || summary.failures.length > 0) && (
        <div className="rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm">
          {summary.error && <p className="text-ink">{summary.error}</p>}
          {summary.problems.length > 0 && (
            <ul className="space-y-1 text-ink">
              {summary.problems.slice(0, 6).map((problem) => (
                <li key={problem}>{problem}</li>
              ))}
            </ul>
          )}
          {summary.failures.length > 0 && (
            <>
              <p className="font-semibold text-danger">
                {t("app.issue.run.failed", { count: failed })}
              </p>
              <ul className="mt-1.5 space-y-1 break-words text-ink">
                {summary.failures.slice(0, 8).map((failure, index) => (
                  <li key={`${failure.label}-${index}`}>
                    <span className="font-semibold">{failure.label}</span>: {failure.reason}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}

      {summary.warnings.length > 0 && (
        <div className="rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-ink">
          <p className="font-semibold">
            {t("app.issue.run.warnings", { count: summary.warnings.length })}
          </p>
          <ul className="mt-1.5 space-y-1 break-words">
            {summary.warnings.slice(0, 5).map((warning, index) => (
              <li key={`${warning}-${index}`}>{warning}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-col justify-center gap-2 sm:flex-row">
        {retryableCount > 0 && onRetryFailed && (
          <button type="button" onClick={onRetryFailed} className={buttonStyles({ size: "sm" })}>
            <RotateCcw aria-hidden="true" />
            {t("app.issue.run.retryFailed", { count: retryableCount })}
          </button>
        )}
        <Link
          href={certificatesHref}
          className={buttonStyles({
            variant: retryableCount > 0 && onRetryFailed ? "secondary" : "primary",
            size: "sm",
          })}
        >
          <FileBadge aria-hidden="true" />
          {t("app.issue.run.see")}
        </Link>
        <Link href={issueHref} className={buttonStyles({ variant: "secondary", size: "sm" })}>
          <RotateCcw aria-hidden="true" />
          {t("app.issue.run.again")}
        </Link>
      </div>
    </div>
  );
}
