"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, ThumbsDown, ThumbsUp } from "lucide-react";
import { useState } from "react";
import { orgHref } from "@/components/app/nav";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { cn } from "@/lib/utils";
import type { HelpArticle, HelpCategory } from "../content";

interface HelpArticleViewProps {
  organizationSlug?: string;
  article: HelpArticle;
  category: HelpCategory | undefined;
  related: readonly HelpArticle[];
  onBack: () => void;
  onSelectArticle: (id: string) => void;
  onOpenTicket: () => void;
}

/** Dedicated editorial article reader (replaces cramped accordions). */
export function HelpArticleView({
  organizationSlug,
  article,
  category,
  related,
  onBack,
  onSelectArticle,
  onOpenTicket,
}: HelpArticleViewProps) {
  const { t, language } = useLanguage();
  const [vote, setVote] = useState<"yes" | "no" | null>(null);

  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-2xl border border-line bg-paper">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3.5 sm:px-7">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-soft transition-colors hover:text-ink"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            <span>{t("app.helpCenter.backToTopics")}</span>
          </button>
          {category && (
            <span className="text-xs font-medium text-ink-soft">{category.title[language]}</span>
          )}
        </div>

        <div className="px-5 py-6 sm:px-7 sm:py-7">
          <h2 className="text-balance text-xl font-bold tracking-[-0.01em] text-ink sm:text-2xl">
            {article.title[language]}
          </h2>
          <p className="mt-2 max-w-[62ch] text-sm leading-relaxed text-ink-soft">
            {article.summary[language]}
          </p>

          <ol className="mt-6 space-y-4 border-t border-line pt-6">
            {article.steps[language].map((step, index) => (
              <li key={step} className="flex items-start gap-3.5">
                <span className="mt-0.5 font-mono text-xs font-bold tabular-nums text-brand-strong">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <p className="text-sm leading-relaxed text-ink">{step}</p>
              </li>
            ))}
          </ol>

          {organizationSlug && article.actionSegment && article.actionLabel && (
            <div className="mt-7 flex flex-wrap items-center gap-3 border-t border-line pt-5">
              <Link
                href={orgHref(organizationSlug, article.actionSegment)}
                className={buttonStyles({ size: "sm" })}
              >
                {article.actionLabel[language]}
                <ArrowRight aria-hidden="true" />
              </Link>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface/50 px-5 py-3.5 sm:px-7">
          <span className="text-xs font-medium text-ink-soft">
            {vote ? t("app.helpCenter.feedbackThanks") : t("app.helpCenter.wasHelpful")}
          </span>
          <div className="flex items-center gap-1.5">
            {vote === "no" ? (
              <button
                type="button"
                onClick={onOpenTicket}
                className={buttonStyles({ variant: "secondary", size: "sm" })}
              >
                {t("app.helpCenter.reportIssue")}
                <ArrowRight aria-hidden="true" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setVote("yes")}
                  aria-pressed={vote === "yes"}
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors",
                    vote === "yes"
                      ? "border-verified/40 bg-verified/10 text-verified"
                      : "border-line bg-paper text-ink-soft hover:text-ink",
                  )}
                >
                  {vote === "yes" ? (
                    <Check className="size-3.5" aria-hidden="true" />
                  ) : (
                    <ThumbsUp className="size-3.5" aria-hidden="true" />
                  )}
                  <span>{t("app.helpCenter.yes")}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setVote("no")}
                  aria-pressed={false}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-paper px-2.5 text-xs font-semibold text-ink-soft transition-colors hover:text-ink"
                >
                  <ThumbsDown className="size-3.5" aria-hidden="true" />
                  <span>{t("app.helpCenter.no")}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold text-ink-soft">
            {t("app.helpCenter.relatedTitle")}
          </h3>
          <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {related.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => onSelectArticle(item.id)}
                  className="group flex h-full w-full items-center justify-between gap-3 rounded-xl border border-line bg-paper px-4 py-3 text-left transition-colors hover:border-ink/30"
                >
                  <span className="line-clamp-2 text-sm font-medium text-ink group-hover:text-brand-strong">
                    {item.title[language]}
                  </span>
                  <ArrowRight
                    className="size-4 shrink-0 text-ink-soft transition-transform motion-safe:group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
