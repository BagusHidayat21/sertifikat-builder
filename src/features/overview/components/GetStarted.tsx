import Link from "next/link";
import { Check } from "lucide-react";
import { orgHref } from "@/components/app/nav";
import { buttonStyles } from "@/components/site/button-styles";
import { getT } from "@/contexts/language/server";
import { cn } from "@/lib/utils";
import { checklistSteps } from "../content";
import type { Checklist } from "../service";

/** The four steps to a first issued certificate, in order; the next one carries the action. */
export async function GetStarted({ slug, checklist }: { slug: string; checklist: Checklist }) {
  const t = await getT();
  const done = checklist.steps.filter((step) => step.done).length;

  return (
    <section aria-labelledby="start-title" className="rounded-2xl border border-line bg-paper">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line px-5 py-4 sm:px-6">
        <h2 id="start-title" className="font-semibold text-ink">
          {t("app.start.title")}
        </h2>
        <p className="text-sm text-ink-soft">
          {t("app.start.progress", { done: String(done), total: String(checklist.steps.length) })}
        </p>
      </div>
      <ol className="divide-y divide-line">
        {checklist.steps.map((step, index) => {
          const info = checklistSteps[step.id];
          const isNext = step.id === checklist.next;
          return (
            <li
              key={step.id}
              className={cn("flex gap-4 px-5 py-4 sm:px-6", isNext && "bg-brand/[0.04]")}
            >
              <span
                className={cn(
                  "mt-0.5 grid size-7 shrink-0 place-items-center rounded-full border text-xs font-bold",
                  step.done
                    ? "border-verified bg-verified text-paper"
                    : isNext
                      ? "border-brand-strong text-brand-strong"
                      : "border-line text-ink-soft",
                )}
              >
                {step.done ? <Check className="size-4" aria-hidden="true" /> : index + 1}
              </span>
              <div className="min-w-0 flex-1">
                <h3
                  className={cn(
                    "font-medium",
                    step.done ? "text-ink-soft line-through" : "text-ink",
                  )}
                >
                  {t(info.title)}
                  {step.done && <span className="sr-only"> ({t("app.start.done")})</span>}
                </h3>
                {!step.done && (
                  <p className="mt-1 text-sm leading-relaxed text-ink-soft">{t(info.body)}</p>
                )}
                {isNext && (
                  <Link
                    href={orgHref(slug, info.segment)}
                    className={buttonStyles({ size: "sm", className: "mt-3" })}
                  >
                    {t(info.action)}
                  </Link>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
