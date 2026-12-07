"use client";

import type { Route } from "next";
import { ClipboardPaste, FileSpreadsheet, PenLine, Users } from "lucide-react";
import { useMemo } from "react";
import { type TranslationKey, useLanguage } from "@/contexts/language";
import type { Member } from "@/features/members";
import { cn } from "@/lib/utils";
import { type NameFitCandidate, useNameFitWarnings } from "../../../hooks/useNameFitWarnings";
import type { IssueSource, IssueWizardState } from "../../../hooks/useIssueWizard";
import { ExcelSource } from "./ExcelSource";
import { ManualSource } from "./ManualSource";
import { NameFitWarningBanner } from "./NameFitWarningBanner";
import { PasteSource } from "./PasteSource";
import { RecipientPicker } from "./RecipientPicker";

interface StepRecipientsProps {
  wizard: IssueWizardState;
  members: Member[];
  recipientsHref: Route;
}

const SOURCES: Array<{
  value: IssueSource;
  icon: typeof Users;
  labelKey: TranslationKey;
  hintKey: TranslationKey;
}> = [
  {
    value: "list",
    icon: Users,
    labelKey: "app.issue.source.list",
    hintKey: "app.issue.source.listHint",
  },
  {
    value: "excel",
    icon: FileSpreadsheet,
    labelKey: "app.issue.source.excel",
    hintKey: "app.issue.source.excelHint",
  },
  {
    value: "paste",
    icon: ClipboardPaste,
    labelKey: "app.issue.source.paste",
    hintKey: "app.issue.source.pasteHint",
  },
  {
    value: "manual",
    icon: PenLine,
    labelKey: "app.issue.source.manual",
    hintKey: "app.issue.source.manualHint",
  },
];

/** Step 2: who gets a certificate: saved recipients, an Excel file, pasted rows, or typed in. */
export function StepRecipients({ wizard, members, recipientsHref }: StepRecipientsProps) {
  const { t } = useLanguage();
  const nameColumn = wizard.mapping.name;
  const candidates = useMemo<NameFitCandidate[]>(() => {
    if (wizard.fromSheet && wizard.sheet && nameColumn) {
      return wizard.sheet.rows.map((row, idx) => ({
        row: idx + 1,
        name: String(row[nameColumn] ?? "").trim(),
      }));
    }
    return wizard.recipients.map((r) => ({ row: null, name: r.name }));
  }, [wizard.fromSheet, wizard.sheet, nameColumn, wizard.recipients]);

  const nameWarnings = useNameFitWarnings(
    wizard.layout,
    Boolean(wizard.template?.is_dual_template),
    candidates,
  );

  return (
    <div className="space-y-5">
      <fieldset>
        <legend className="text-sm text-ink-soft">{t("app.issue.source.lead")}</legend>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {SOURCES.map(({ value, icon: Icon, labelKey, hintKey }) => {
            const checked = wizard.source === value;
            return (
              <label
                key={value}
                className={cn(
                  "flex min-w-0 cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 transition-colors",
                  "has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand",
                  checked
                    ? "border-brand bg-brand/5 ring-1 ring-brand"
                    : "border-line hover:border-ink/30",
                )}
              >
                <input
                  type="radio"
                  name="source"
                  value={value}
                  checked={checked}
                  onChange={() => wizard.setSource(value)}
                  className="sr-only"
                />
                <Icon
                  className={cn(
                    "mt-0.5 size-5 shrink-0",
                    checked ? "text-brand-strong" : "text-ink-soft",
                  )}
                  aria-hidden="true"
                />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-ink">{t(labelKey)}</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-ink-soft">
                    {t(hintKey)}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {wizard.source === "list" && (
        <RecipientPicker
          members={members}
          selected={wizard.selected}
          onChange={wizard.setSelected}
          recipientsHref={recipientsHref}
        />
      )}
      {wizard.source === "excel" && (
        <ExcelSource
          targets={wizard.targets}
          sheet={wizard.sheet}
          onSheet={wizard.setSheet}
          mapping={wizard.mapping}
          onMapping={wizard.setMapping}
          templateName={wizard.template?.name ?? ""}
        />
      )}
      {wizard.source === "paste" && (
        <PasteSource
          paste={wizard.paste}
          targets={wizard.targets}
          mapping={wizard.mapping}
          onMapping={wizard.setMapping}
        />
      )}
      {wizard.source === "manual" && (
        <ManualSource rows={wizard.manual} onChange={wizard.setManual} />
      )}

      <NameFitWarningBanner warnings={nameWarnings} />
    </div>
  );
}
