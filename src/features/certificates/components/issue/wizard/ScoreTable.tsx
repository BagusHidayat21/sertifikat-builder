"use client";

import { inputStyles } from "@/components/site/Field";
import { useLanguage } from "@/contexts/language";
import { cn } from "@/lib/utils";
import type { IssueRecipient } from "../../../hooks/useIssueWizard";
import type { IssueField } from "../../../issue-plan";

interface ScoreTableProps {
  fields: IssueField[];
  recipients: IssueRecipient[];
  scores: Record<string, Record<string, string>>;
  onChange: (recipientKey: string, fieldId: string, value: string) => void;
}

/** One row per recipient, one column per score: fill it like a spreadsheet. */
export function ScoreTable({ fields, recipients, scores, onChange }: ScoreTableProps) {
  const { t } = useLanguage();
  return (
    <div className="max-h-[28rem] overflow-auto rounded-xl border border-line">
      <table className="w-full min-w-max border-collapse text-sm">
        <thead className="sticky top-0 z-10 bg-surface">
          <tr>
            <th
              scope="col"
              className="sticky left-0 bg-surface px-3 py-2 text-left text-xs font-semibold text-ink-soft"
            >
              {t("app.issue.details.recipient")}
            </th>
            {fields.map((field) => (
              <th
                key={field.id}
                scope="col"
                className="px-2 py-2 text-left text-xs font-semibold text-ink-soft"
              >
                {field.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {recipients.map((recipient) => (
            <tr key={recipient.key}>
              <th
                scope="row"
                className="sticky left-0 max-w-[12rem] truncate bg-paper px-3 py-1.5 text-left font-semibold text-ink"
              >
                {recipient.name}
              </th>
              {fields.map((field) => {
                const value = scores[recipient.key]?.[field.id] ?? "";
                return (
                  <td key={field.id} className="px-2 py-1.5">
                    <input
                      value={value}
                      onChange={(e) => onChange(recipient.key, field.id, e.target.value)}
                      aria-label={t("app.issue.details.scoreOf", {
                        field: field.label,
                        name: recipient.name,
                      })}
                      placeholder={field.fallback}
                      maxLength={60}
                      className={cn(
                        inputStyles,
                        "h-9 w-28 px-2.5 text-sm",
                        !value.trim() && "bg-surface/60",
                      )}
                    />
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
