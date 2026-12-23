"use client";

import { Hash } from "lucide-react";
import { TextareaField, SelectField } from "@/components/app/fields";
import { Field } from "@/components/site/Field";
import { useLanguage } from "@/contexts/language";
import { formatDateString } from "@/lib/utils/certificate-formatters";
import { extractVariablesFromLayer } from "@/lib/utils/variable-parser";
import { ISSUE_DATE_FORMATS, type IssueDateFormat } from "../../../types";
import type { IssueWizardState } from "../../../hooks/useIssueWizard";
import { fieldLabel, isRequired, numberingDate, type Validity } from "../../../issue-plan";
import { sampleNumbers } from "../../../numbering";
import { ScoreTable } from "./ScoreTable";

const VALIDITY: Validity[] = ["none", "1", "2", "3", "5", "custom"];

function Section({
  title,
  lead,
  children,
}: {
  title: string;
  lead?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="grid grid-cols-1 gap-4 border-b border-line pb-6 last:border-b-0 last:pb-0 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-8">
      <div className="min-w-0">
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
        {lead && <p className="mt-1 text-sm leading-relaxed text-ink-soft">{lead}</p>}
      </div>
      <div className="min-w-0 space-y-4">{children}</div>
    </section>
  );
}

/** Step 3: dates, how they print, the number, and the values the template asks for. */
export function StepDetails({ wizard }: { wizard: IssueWizardState }) {
  const { t } = useLanguage();
  const { fields, layout } = wizard;
  const excel = wizard.fromSheet;
  const usesDescription = (layout?.certificate?.textLayers ?? []).some((layer) => {
    if (layer.id === "description") return true;
    if (extractVariablesFromLayer(layer).includes("description")) return true;
    if (layer.showWhen?.filled?.includes("description")) return true;
    if (layer.showWhen?.empty?.includes("description")) return true;
    return false;
  });
  const dateFields = excel ? [] : fields.custom.filter((field) => field.date);
  const otherFields = fields.custom.filter((field) => !dateFields.includes(field));
  const numbering = layout?.numbering?.certificateNo;
  const numberFromExcel = excel && wizard.mapping.certificate_no;
  // Every number the template makes by itself, with an example of the first one issued today.
  const numberDate = numberingDate(
    layout,
    excel ? wizard.sheetRows : null,
    wizard.mapping,
    wizard.issueDate,
  );
  const sample = layout?.numbering ? sampleNumbers(layout.numbering, numberDate) : null;
  const numbers: Array<[string, string]> = sample
    ? [
        ...(numberFromExcel
          ? []
          : [[t("app.issue.details.numberCertificate"), sample.certificateNo] as [string, string]]),
        ...Object.entries(sample.variables).map(
          ([key, value]) => [fieldLabel(key), value] as [string, string],
        ),
      ]
    : [];
  const datesWrong = Boolean(wizard.expiredDate) && wizard.expiredDate <= wizard.issueDate;

  return (
    <div className="space-y-6">
      <Section title={t("app.batch.sectionTitle")} lead={t("app.batch.sectionLead")}>
        <Field
          label={t("app.batch.fieldLabel")}
          placeholder={t("app.batch.placeholder")}
          hint={t("app.batch.fieldHint")}
          value={wizard.batchName}
          onChange={(e) => wizard.setBatchName(e.target.value)}
          maxLength={120}
        />
      </Section>

      <Section
        title={t("app.issue.details.datesTitle")}
        lead={
          wizard.issueDateFrom
            ? t("app.issue.details.datesFromLead", { field: fieldLabel(wizard.issueDateFrom) })
            : t("app.issue.details.datesLead")
        }
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {!wizard.issueDateFrom && (
            <Field
              label={t("app.issue.details.issueDate")}
              type="date"
              value={wizard.issueDate}
              onChange={(e) => wizard.setIssueDate(e.target.value)}
              required
            />
          )}
          {dateFields.map((field) => (
            <Field
              key={field.id}
              label={field.label}
              type="date"
              value={wizard.custom[field.id] ?? ""}
              min={
                field.id === wizard.issueDateFrom
                  ? dateFields
                      .filter((other) => other.id !== field.id)
                      .map((other) => wizard.custom[other.id] ?? "")
                      .sort()
                      .pop() || undefined
                  : undefined
              }
              max={field.id === wizard.issueDateFrom ? undefined : wizard.issueDate || undefined}
              onChange={(e) => wizard.setCustom({ ...wizard.custom, [field.id]: e.target.value })}
              required={isRequired(field)}
            />
          ))}
          <SelectField
            label={t("app.issue.details.validity")}
            value={wizard.validity}
            onChange={(e) => wizard.setValidity(e.target.value as Validity)}
          >
            {VALIDITY.map((value) => (
              <option key={value} value={value}>
                {value === "custom"
                  ? t("app.issue.details.validityCustom")
                  : value === "none"
                    ? t("app.issue.details.validityNone")
                    : t("app.issue.details.validityYears", { n: value })}
              </option>
            ))}
          </SelectField>
          {wizard.validity === "custom" && (
            <Field
              label={t("app.issue.details.expiry")}
              type="date"
              value={wizard.customExpiry}
              min={wizard.issueDate}
              onChange={(e) => wizard.setCustomExpiry(e.target.value)}
              error={datesWrong ? t("app.issue.details.expiryError") : undefined}
            />
          )}
          <SelectField
            label={t("app.issue.details.format")}
            value={wizard.dateFormat}
            onChange={(e) => wizard.setDateFormat(e.target.value as IssueDateFormat)}
            hint={
              wizard.expiredDate && !datesWrong
                ? t("app.issue.details.validUntil", {
                    date: formatDateString(wizard.expiredDate, wizard.dateFormat),
                  })
                : undefined
            }
          >
            {ISSUE_DATE_FORMATS.map((format) => (
              <option key={format} value={format}>
                {formatDateString(wizard.issueDate || "2026-08-17", format)}
              </option>
            ))}
          </SelectField>
        </div>
      </Section>

      <Section title={t("app.issue.details.numberTitle")} lead={t("app.issue.details.numberLead")}>
        <p className="flex items-start gap-3 rounded-xl bg-surface px-4 py-3 text-sm text-ink">
          <Hash className="mt-0.5 size-4 shrink-0 text-brand-strong" aria-hidden="true" />
          <span>
            {numberFromExcel
              ? t("app.issue.details.numberExcel", { column: wizard.mapping.certificate_no })
              : numbering
                ? t("app.issue.details.numberPattern", { pattern: numbering })
                : t("app.issue.details.numberAuto")}
          </span>
        </p>
        {numbers.length > 0 && (
          <dl className="divide-y divide-line rounded-xl border border-line text-sm">
            {numbers.map(([label, example]) => (
              <div
                key={label}
                className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-2.5"
              >
                <dt className="text-ink-soft">{label}</dt>
                <dd className="min-w-0 break-all text-right font-mono text-[0.8125rem] font-semibold text-ink">
                  {example}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </Section>

      {wizard.hasSignatures && (
        <Section
          title={t("app.issue.details.signaturesTitle")}
          lead={t("app.issue.details.signaturesLead")}
        >
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-paper px-4 py-3 text-sm">
            <input
              type="checkbox"
              checked={wizard.includeSignatures}
              onChange={(e) => wizard.setIncludeSignatures(e.target.checked)}
              className="mt-0.5 size-4 shrink-0 accent-brand"
            />
            <span>
              <span className="block font-semibold text-ink">
                {t("app.issue.details.includeSignatures")}
              </span>
              <span className="mt-0.5 block text-xs text-ink-soft">
                {t("app.issue.details.includeSignaturesHint")}
              </span>
            </span>
          </label>
        </Section>
      )}

      {usesDescription && (
        <Section title={t("app.issue.details.descriptionTitle")}>
          <TextareaField
            label={t("app.issue.details.description")}
            hint={t(
              excel ? "app.issue.details.descriptionExcel" : "app.issue.details.descriptionHint",
            )}
            value={wizard.description}
            onChange={(e) => wizard.setDescription(e.target.value)}
            maxLength={500}
            rows={2}
          />
        </Section>
      )}

      {!excel && otherFields.length > 0 && (
        <Section
          title={t("app.issue.details.customTitle")}
          lead={t("app.issue.details.customLead")}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {otherFields.map((field) => (
              <Field
                key={field.id}
                label={field.label}
                value={wizard.custom[field.id] ?? field.fallback ?? ""}
                onChange={(e) => wizard.setCustom({ ...wizard.custom, [field.id]: e.target.value })}
                maxLength={200}
                required={isRequired(field)}
                hint={field.fallback ? t("app.issue.details.fallbackHint") : undefined}
              />
            ))}
          </div>
        </Section>
      )}

      {!excel && fields.scores.length > 0 && (
        <Section
          title={t("app.issue.details.scoresTitle")}
          lead={t("app.issue.details.scoresLead")}
        >
          <ScoreTable
            fields={fields.scores}
            recipients={wizard.recipients}
            scores={wizard.scores}
            onChange={wizard.setScore}
          />
        </Section>
      )}

      {excel && (
        <p className="rounded-xl bg-surface px-4 py-3 text-sm text-ink-soft">
          {t("app.issue.details.excelNote")}
        </p>
      )}
    </div>
  );
}
