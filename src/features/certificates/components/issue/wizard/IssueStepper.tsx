"use client";

import { Check } from "lucide-react";
import { useLanguage } from "@/contexts/language";
import { cn } from "@/lib/utils";
import { ISSUE_STEPS } from "../../../hooks/useIssueWizard";

interface IssueStepperProps {
  current: number;
  /** Why a step cannot be opened yet (an earlier step is incomplete), or null. */
  blockedBefore: (index: number) => string | null;
  onSelect: (index: number) => void;
}

/**
 * Numbered steps joined by a line: done = green check, current = solid blue, next = outline.
 * Any step opens once every step before it is complete, so "Review" is one click away.
 */
export function IssueStepper({ current, blockedBefore, onSelect }: IssueStepperProps) {
  const { t } = useLanguage();
  return (
    <ol className="flex items-center gap-2 sm:gap-3">
      {ISSUE_STEPS.map((step, index) => {
        const done = index < current;
        const active = index === current;
        const label = t(`app.issue.wizardStep.${step}`);
        const blocked = active ? null : blockedBefore(index);
        const open = !active && !blocked;
        return (
          <li key={step} className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3 last:flex-none">
            <button
              type="button"
              onClick={() => onSelect(index)}
              disabled={!open}
              aria-current={active ? "step" : undefined}
              title={blocked ? t(blocked) : undefined}
              className="group flex min-w-0 items-center gap-2.5 rounded-lg text-left disabled:cursor-default"
            >
              <span
                aria-hidden="true"
                className={cn(
                  "grid size-8 shrink-0 place-items-center rounded-full border text-sm font-bold transition-colors",
                  done && "border-verified bg-verified text-paper",
                  active && "border-brand-strong bg-brand-strong text-brand-on",
                  !done && !active && "border-line bg-paper text-ink-soft",
                  !done && open && "group-hover:border-brand group-hover:text-brand-strong",
                )}
              >
                {done ? <Check className="size-4" /> : index + 1}
              </span>
              <span
                className={cn(
                  "hidden truncate text-sm font-semibold md:block",
                  active ? "text-ink" : "text-ink-soft",
                  open && "group-hover:text-ink",
                )}
              >
                {label}
              </span>
              <span className="sr-only md:hidden">{label}</span>
            </button>
            {index < ISSUE_STEPS.length - 1 && (
              <span
                aria-hidden="true"
                className={cn("h-px min-w-4 flex-1", done ? "bg-verified" : "bg-line")}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}
