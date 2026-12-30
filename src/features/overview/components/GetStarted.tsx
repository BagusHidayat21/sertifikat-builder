import Link from "next/link";
import { Check } from "lucide-react";
import { Panel } from "@/components/app/Panel";
import { orgHref } from "@/components/app/nav";
import { buttonStyles } from "@/components/site/button-styles";
import { getT } from "@/contexts/language/server";
import { cn } from "@/lib/utils";
import { checklistSteps } from "../content";
import type { Checklist } from "../service";

/**
 * The four steps to a first issued certificate, joined by a line: done steps carry a green tick,
 * the next one is open with its explanation and action, later ones wait in grey.
 */
export async function GetStarted({ slug, checklist }: { slug: string; checklist: Checklist }) {
  const t = await getT();
  const done = checklist.steps.filter((step) => step.done).length;
  const total = checklist.steps.length;

  return (
    <Panel
      id="start-title"
      title={t("app.start.title")}
      description={t("app.start.progress", { done: String(done), total: String(total) })}
      className="h-full"
    >
      <div aria-hidden="true" className="-mt-1 mb-5 h-1.5 overflow-hidden rounded-full bg-surface">
        <div
          className="h-full rounded-full bg-verified transition-[width] duration-500"
          style={{ width: `${(done / total) * 100}%` }}
        />
      </div>
      <ol>
        {checklist.steps.map((step, index) => {
          const info = checklistSteps[step.id];
          const isNext = step.id === checklist.next;
          const isLast = index === total - 1;
          return (
            <li key={step.id} className="relative flex gap-3.5 pb-5 last:pb-0">
              {!isLast && (
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute left-[0.8125rem] bottom-0 top-8 w-px",
                    step.done ? "bg-verified/50" : "bg-line",
                  )}
                />
              )}
              <span
                aria-hidden="true"
                className={cn(
                  "relative grid size-[1.625rem] shrink-0 place-items-center rounded-full text-xs font-bold",
                  step.done
                    ? "bg-verified text-paper"
                    : isNext
                      ? "bg-brand-strong text-brand-on ring-4 ring-brand/15"
                      : "border border-line bg-paper text-ink-soft",
                )}
              >
                {step.done ? <Check className="size-3.5" strokeWidth={3} /> : index + 1}
              </span>
              <div className="min-w-0 flex-1 pt-0.5">
                <h3
                  className={cn(
                    "text-sm leading-snug",
                    isNext ? "font-semibold text-ink" : "font-medium",
                    step.done ? "text-ink-soft" : !isNext && "text-ink",
                  )}
                >
                  {t(info.title)}
                  {step.done && <span className="sr-only"> ({t("app.start.done")})</span>}
                </h3>
                {isNext && (
                  <>
                    <p className="mt-1 text-sm leading-relaxed text-ink-soft">{t(info.body)}</p>
                    <Link
                      href={orgHref(slug, info.segment)}
                      className={buttonStyles({ size: "sm", className: "mt-3" })}
                    >
                      {t(info.action)}
                    </Link>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}
