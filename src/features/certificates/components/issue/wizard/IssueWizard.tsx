"use client";

import type { Route } from "next";
import { ArrowLeft, ArrowRight, Stamp } from "lucide-react";
import { useCallback, useMemo } from "react";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import type { Member } from "@/features/members";
import type { Template } from "@/features/templates";
import { useIssueRun } from "../../../hooks/useIssueRun";
import { ISSUE_STEPS, type IssueSource, useIssueWizard } from "../../../hooks/useIssueWizard";
import { buildIssueParams, firstRecipientValues, type IssueAnswers } from "../../../issue-params";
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
function previewNumbers(answers: IssueAnswers) {
  const numbering = answers.template.layout_config?.numbering;
  const date = numberingDate(
    answers.template.layout_config,
    isSheetSource(answers.source) ? answers.sheetRows : null,
    answers.mapping,
    answers.issueDate,
  );
  const sample = numbering ? sampleNumbers(numbering, date) : null;
  const yymmdd = date.slice(2).replaceAll("-", "");
  return {
    certificateNo: sample?.certificateNo ?? `${yymmdd}001`,
    checkNumber: sample?.checkNumber ?? "",
    verifyUrl: buildVerifyUrl("contoh"),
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

  const answers: IssueAnswers | null = wizard.template
    ? {
        template: wizard.template,
        source: wizard.source,
        fields: wizard.fields,
        recipients: wizard.recipients,
        members,
        sheetRows: wizard.sheet?.rows ?? [],
        mapping: wizard.mapping,
        issueDate: wizard.issueDate,
        expiredDate: wizard.expiredDate,
        dateFormat: wizard.dateFormat,
        description: wizard.description,
        custom: wizard.custom,
        scores: wizard.scores,
      }
    : null;
  const reviewing = ISSUE_STEPS[wizard.step] === "review";
  const values = useMemo(
    () => (answers && reviewing ? firstRecipientValues(answers, previewNumbers(answers)) : null),
    // Drawn once per visit of the review step; answers cannot change while it is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [reviewing, wizard.template?.id],
  );

  const blocker = wizard.blocker(wizard.step);
  const last = wizard.step === ISSUE_STEPS.length - 1;

  function next() {
    if (blocker) return;
    if (!last) {
      wizard.setStep(wizard.step + 1);
      return;
    }
    if (answers) void run.start(buildIssueParams(answers), wizard.count);
  }

  if (run.state.phase !== "idle") {
    return (
      <section className="rounded-2xl border border-line bg-paper">
        <IssueRun state={run.state} certificatesHref={hrefs.certificates} issueHref={hrefs.issue} />
      </section>
    );
  }

  const step = ISSUE_STEPS[wizard.step];
  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_19rem]">
      <section
        aria-label={t("app.action.issue")}
        className="overflow-hidden rounded-2xl border border-line bg-paper"
      >
        <div className="border-b border-line px-5 py-4">
          <IssueStepper
            current={wizard.step}
            blockedBefore={wizard.blockedBefore}
            onSelect={(index) => wizard.setStep(index)}
          />
        </div>

        <div className="px-5 py-5">
          <h2 className="mb-4 text-lg font-bold text-ink">{t(`app.issue.title.${step}`)}</h2>
          {step === "template" && (
            <StepTemplate
              templates={options}
              value={wizard.templateId}
              onChange={wizard.chooseTemplate}
              templatesHref={hrefs.templates}
            />
          )}
          {step === "recipients" && (
            <StepRecipients wizard={wizard} members={members} recipientsHref={hrefs.recipients} />
          )}
          {step === "details" && <StepDetails wizard={wizard} />}
          {step === "review" && answers && (
            <StepReview wizard={wizard} answers={answers} values={values} />
          )}
        </div>

        <div className="flex flex-col-reverse gap-3 border-t border-line bg-surface/50 px-5 py-3.5 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={() => wizard.setStep(wizard.step - 1)}
            disabled={wizard.step === 0}
            className={buttonStyles({ variant: "secondary", size: "sm" })}
          >
            <ArrowLeft aria-hidden="true" />
            {t("app.issue.back")}
          </button>
          <p className="flex-1 text-sm text-ink-soft sm:text-right" aria-live="polite">
            {blocker ? t(blocker) : null}
          </p>
          <button
            type="button"
            onClick={next}
            disabled={Boolean(blocker)}
            className={buttonStyles({ size: "sm" })}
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
