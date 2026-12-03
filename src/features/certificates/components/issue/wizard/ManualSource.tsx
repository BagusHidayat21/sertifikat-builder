"use client";

import { Plus, X } from "lucide-react";
import { inputStyles } from "@/components/site/Field";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { cn } from "@/lib/utils";
import { blankManualRow } from "../../../hooks/useIssueWizard";
import { isEmail, type ManualRecipient } from "../../../issue-plan";

interface ManualSourceProps {
  rows: ManualRecipient[];
  onChange: (rows: ManualRecipient[]) => void;
}

const MAX_MANUAL = 50;

/** Type a few recipients in: name and (optionally) email per row. Enter adds the next row. */
export function ManualSource({ rows, onChange }: ManualSourceProps) {
  const { t } = useLanguage();

  function update(key: string, field: "name" | "email", value: string) {
    onChange(rows.map((row) => (row.key === key ? { ...row, [field]: value } : row)));
  }
  function add() {
    if (rows.length < MAX_MANUAL) onChange([...rows, blankManualRow()]);
  }
  function remove(key: string) {
    const next = rows.filter((row) => row.key !== key);
    onChange(next.length > 0 ? next : [blankManualRow()]);
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-ink-soft">{t("app.issue.manual.lead")}</p>
      <div className="hidden grid-cols-[2rem_minmax(0,1.2fr)_minmax(0,1fr)_2.25rem] gap-2 px-1 text-xs font-semibold text-ink-soft sm:grid">
        <span />
        <span>{t("app.issue.manual.name")}</span>
        <span>
          {t("app.issue.manual.email")}{" "}
          <span className="font-normal">({t("app.issue.optional")})</span>
        </span>
        <span />
      </div>
      <ol className="space-y-2">
        {rows.map((row, index) => {
          const badEmail = Boolean(row.email.trim()) && !isEmail(row.email);
          return (
            <li
              key={row.key}
              className="grid grid-cols-[2rem_minmax(0,1fr)_2.25rem] items-start gap-2 sm:grid-cols-[2rem_minmax(0,1.2fr)_minmax(0,1fr)_2.25rem]"
            >
              <span className="grid h-10 place-items-center text-sm font-semibold text-ink-soft">
                {index + 1}
              </span>
              <input
                value={row.name}
                onChange={(e) => update(row.key, "name", e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && index === rows.length - 1) {
                    e.preventDefault();
                    add();
                  }
                }}
                placeholder={t("app.issue.manual.namePlaceholder")}
                aria-label={t("app.issue.manual.nameOf", { n: index + 1 })}
                maxLength={120}
                className={cn(inputStyles, "h-10 text-sm")}
              />
              <input
                type="email"
                value={row.email}
                onChange={(e) => update(row.key, "email", e.target.value)}
                placeholder="nama@contoh.com"
                aria-label={t("app.issue.manual.emailOf", { n: index + 1 })}
                aria-invalid={badEmail || undefined}
                className={cn(
                  inputStyles,
                  "col-start-2 h-10 text-sm sm:col-start-auto",
                  badEmail && "border-danger",
                )}
              />
              <button
                type="button"
                onClick={() => remove(row.key)}
                aria-label={t("app.issue.manual.remove", { n: index + 1 })}
                className="row-start-1 grid size-10 place-items-center rounded-lg text-ink-soft transition-colors hover:bg-surface hover:text-danger sm:row-start-auto"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ol>
      <button
        type="button"
        onClick={add}
        disabled={rows.length >= MAX_MANUAL}
        className={buttonStyles({ variant: "secondary", size: "sm" })}
      >
        <Plus aria-hidden="true" />
        {t("app.issue.manual.add")}
      </button>
    </div>
  );
}
