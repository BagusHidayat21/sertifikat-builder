"use client";

import type { Route } from "next";
import { ArrowLeft, ArrowRight, Stamp } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import type { IssueQuote } from "@/features/billing";
import type { Member } from "@/features/members";
import type { Template } from "@/features/templates";
import { useIssueRun } from "../../../hooks/useIssueRun";
import { ISSUE_STEPS, type IssueSource, useIssueWizard } from "../../../hooks/useIssueWizard";
import { buildIssueParams, type IssueAnswers, recipientValues } from "../../../issue-params";
import { isSheetSource, numberingDate } from "../../../issue-plan";
import { buildVerifyUrl, sampleNumbers } from "../../../numbering";
import { IssueRun } from "./IssueRun";
import { IssueStepper } from "./IssueStepper";
import { IssueSummary } from "./IssueSummary";
import { StepDetails } from "./StepDetails";
import { StepRecipients } from "./StepRecipients";
import { StepReview } from "./StepReview";
import { StepTemplate } from "./StepTemplate";
import type { IssueTemplateOption } from "./types";

/** Sample numbers for the review preview, in the template's own formats (nothing reserved). */
function previewNumbers(answers: IssueAnswers, previewIndex = 0) {
  const numbering = answers.template.layout_config?.numbering;
  const date = numberingDate(
    answers.template.layout_config,
    isSheetSource(answers.source) ? answers.sheetRows : null,
    answers.mapping,
    answers.issueDate,
  );
  const seq = previewIndex + 1;
  const sample = numbering ? sampleNumbers(numbering, date, seq) : null;
  const yymmdd = date.slice(2).replaceAll("-", "");
  const certificateNo = sample?.certificateNo ?? `${yymmdd}${String(seq).padStart(3, "0")}`;
  return {
    certificateNo,
    checkNumber: sample?.checkNumber ?? "",
    verifyUrl: buildVerifyUrl(sample?.checkNumber || certificateNo),
    variables: sample?.variables ?? {},
  };
}

interface IssueWizardProps {
  tenantId: string;
  /** The organization's address name, for saving the recipients of an Excel issue. */
  slug: string;
  templates: Template[];
  options: IssueTemplateOption[];
  members: Member[];
  initialTemplateId?: string;
  initialSource?: IssueSource;
  /** Open on the recipients step (the template came from a card on the issue page). */
  templateChosen?: boolean;
  hrefs: { issue: Route; templates: Route; recipients: Route; certificates: Route };
}

/**
 * The issue page (/org/[org]/penerbitan/baru): four steps on one page with a summary beside
 * them, then a progress view. Certificates are drawn and saved in this browser tab.
 */
export function IssueWizard({
  tenantId,
  slug,
  templates,
  options,
  members,
  initialTemplateId,
  initialSource,
  templateChosen = false,
  hrefs,
}: IssueWizardProps) {
  const { t } = useLanguage();
  const columnLabels = useMemo(
    () => ({
      name: t("app.issue.column.name"),
      email: t("app.issue.column.email"),
      certificate_no: t("app.issue.column.number"),
      description: t("app.issue.column.description"),
      issue_date: t("app.issue.column.date"),
    }),
    [t],
  );
  const untitledColumn = useCallback(
    (position: number) => t("app.issue.paste.untitled", { n: position }),
    [t],
  );
  const wizard = useIssueWizard({
    templates,
    members,
    initialTemplateId,
    initialSource,
    initialStep: templateChosen ? 1 : 0,
    columnLabels,
    untitledColumn,
  });
  const run = useIssueRun(tenantId, slug);
  // Which of the recipients being issued the review preview shows (0 = the first).
  const [previewIndex, setPreviewIndex] = useState(0);
  const [promoCode, setPromoCode] = useState("");
  const [quote, setQuote] = useState<IssueQuote | null>(null);

  const answers: IssueAnswers | null = wizard.template
    ? {
        template: wizard.template,
        source: wizard.source,
        fields: wizard.fields,
        recipients: wizard.recipients,
        members,
        sheetRows: wizard.sheetRows,
        mapping: wizard.mapping,
        issueDate: wizard.issueDate,
        expiredDate: wizard.expiredDate,
        dateFormat: wizard.dateFormat,
        description: wizard.description,
        batchName: wizard.batchName,
        custom: wizard.custom,
        scores: wizard.scores,
        includeSignatures: wizard.includeSignatures,
      }
    : null;
  const reviewing = ISSUE_STEPS[wizard.step] === "review";
  const values = useMemo(
    () =>
      answers && reviewing
        ? recipientValues(answers, previewNumbers(answers, previewIndex), previewIndex)
        : null,
    // Drawn per visit of the review step, per chosen rows and per person shown; nothing else can
    // change while the review step is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [reviewing, wizard.template?.id, wizard.selectionKey, previewIndex],
  );

  const blocker = wizard.blocker(wizard.step);
  const last = wizard.step === ISSUE_STEPS.length - 1;
  const creditBlocked = last && quote !== null && !quote.sufficient;
  const promoBlocked =
    last && Boolean(promoCode) && quote !== null && !quote.billingExempt && !quote.promoValid;
  const submitDisabled = Boolean(blocker) || creditBlocked || promoBlocked;

  /** Opens a step; the preview starts again from the first person on the next review. */
  function goTo(index: number) {
    setPreviewIndex(0);
    wizard.setStep(index);
  }

  function next() {
    if (submitDisabled) return;
    if (!last) {
      goTo(wizard.step + 1);
      return;
    }
    if (answers) {
      const sheetContext =
        wizard.fromSheet && wizard.sheet
          ? {
              allRows: wizard.sheet.rows,
              selection: wizard.range,
              mapping: wizard.mapping,
              targets: wizard.targets,
              firstRow: wizard.sheet.firstRow ?? 2,
              answers,
            }
          : undefined;
      void run.start(buildIssueParams(answers), wizard.count, sheetContext, promoCode || undefined);
    }
  }

  if (run.state.phase !== "idle") {
    return (
      <section className="rounded-2xl border border-line bg-paper">
        <IssueRun
          state={run.state}
          certificatesHref={hrefs.certificates}
          issueHref={hrefs.issue}
          retryableCount={run.retryableCount}
          onRetryFailed={() => void run.retryFailed()}
        />
      </section>
    );
  }

  const step = ISSUE_STEPS[wizard.step];
  return (
    <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_19rem]">
      <section
        aria-label={t("app.action.issue")}
        className="min-w-0 overflow-hidden rounded-2xl border border-line bg-paper"
      >
        <div className="border-b border-line px-4 py-4 sm:px-5">
          <IssueStepper
            current={wizard.step}
            blockedBefore={wizard.blockedBefore}
            onSelect={goTo}
          />
        </div>

        <div className="px-4 py-5 sm:px-5">
          <h2 className="mb-4 text-lg font-bold text-ink">{t(`app.issue.title.${step}`)}</h2>
          {step === "template" && (
            <StepTemplate
              templates={options}
              value={wizard.templateId}
              onChange={wizard.chooseTemplate}
              onAdvance={() => goTo(1)}
              templatesHref={hrefs.templates}
            />
          )}
          {step === "recipients" && (
            <StepRecipients wizard={wizard} members={members} recipientsHref={hrefs.recipients} />
          )}
          {step === "details" && <StepDetails wizard={wizard} />}
          {step === "review" && answers && (
            <StepReview
              slug={slug}
              wizard={wizard}
              answers={answers}
              values={values}
              previewIndex={previewIndex}
              onPreviewIndex={setPreviewIndex}
              promoCode={promoCode}
              onPromoCodeChange={setPromoCode}
              onQuoteChange={setQuote}
            />
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-line bg-surface/50 px-4 py-3.5 sm:px-5">
          <button
            type="button"
            onClick={() => goTo(wizard.step - 1)}
            disabled={wizard.step === 0}
            className={buttonStyles({
              variant: "secondary",
              size: "sm",
              className: "whitespace-nowrap",
            })}
          >
            <ArrowLeft aria-hidden="true" />
            {t("app.issue.back")}
          </button>
          <p
            className="order-first w-full text-sm text-ink-soft empty:hidden sm:order-none sm:w-auto sm:flex-1 sm:text-right"
            aria-live="polite"
          >
            {blocker
              ? t(blocker)
              : creditBlocked
                ? t("app.billing.insufficientCredits")
                : promoBlocked
                  ? t("app.billing.promoInvalid")
                  : null}
          </p>
          <button
            type="button"
            onClick={next}
            disabled={submitDisabled}
            className={buttonStyles({
              size: "sm",
              className: "whitespace-nowrap",
            })}
          >
            {last ? (
              <>
                <Stamp aria-hidden="true" />
                {t("app.issue.submit", { count: wizard.count })}
              </>
            ) : (
              <>
                {t("app.issue.next")}
                <ArrowRight aria-hidden="true" />
              </>
            )}
          </button>
        </div>
      </section>

      <IssueSummary wizard={wizard} options={options} />
    </div>
  );
}
