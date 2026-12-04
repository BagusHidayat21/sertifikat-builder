"use client";

import type { Route } from "next";
import { ClipboardPaste, FileSpreadsheet, PenLine, Users } from "lucide-react";
import { useLanguage } from "@/contexts/language";
import type { Member } from "@/features/members";
import { cn } from "@/lib/utils";
import type { IssueSource, IssueWizardState } from "../../../hooks/useIssueWizard";
import { ExcelSource } from "./ExcelSource";
import { ManualSource } from "./ManualSource";
import { PasteSource } from "./PasteSource";
import { RecipientPicker } from "./RecipientPicker";

interface StepRecipientsProps {
  wizard: IssueWizardState;
  members: Member[];
  recipientsHref: Route;
}

const SOURCES: Array<{ value: IssueSource; icon: typeof Users }> = [
  { value: "list", icon: Users },
  { value: "excel", icon: FileSpreadsheet },
  { value: "paste", icon: ClipboardPaste },
  { value: "manual", icon: PenLine },
];

/** Step 2: who gets a certificate: saved recipients, an Excel file, pasted rows, or typed in. */
export function StepRecipients({ wizard, members, recipientsHref }: StepRecipientsProps) {
  const { t } = useLanguage();
  return (
    <div className="space-y-5">
      <fieldset>
        <legend className="text-sm text-ink-soft">{t("app.issue.source.lead")}</legend>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {SOURCES.map(({ value, icon: Icon }) => {
            const checked = wizard.source === value;
            return (
              <label
                key={value}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 transition-colors",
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
                  <span className="block text-sm font-semibold text-ink">
                    {t(`app.issue.source.${value}`)}
                  </span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-ink-soft">
                    {t(`app.issue.source.${value}Hint`)}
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
    </div>
  );
}
