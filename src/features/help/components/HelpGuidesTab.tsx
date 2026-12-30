"use client";

import { ArrowRight, BookOpen, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { EmptyState } from "@/components/app/EmptyState";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { CLIENT_SEARCH_DEBOUNCE_MS, useDebounce } from "@/hooks/useDebounce";
import { cn } from "@/lib/utils";
import { HELP_ARTICLES, HELP_CATEGORIES, type HelpCategoryId } from "../content";
import type { SupportTicketCategory } from "../types";
import { HelpArticleView } from "./HelpArticleView";

interface HelpGuidesTabProps {
  organizationSlug?: string;
  onOpenTicket: (category?: SupportTicketCategory) => void;
}

/** Clean paper-themed guide directory with search, filter pills, and article reader view. */
export function HelpGuidesTab({ organizationSlug, onOpenTicket }: HelpGuidesTabProps) {
  const { t, language } = useLanguage();
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounce(query, CLIENT_SEARCH_DEBOUNCE_MS);
  const [category, setCategory] = useState<HelpCategoryId | "all">("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const needle = debouncedQuery.trim().toLowerCase();
    return HELP_ARTICLES.filter((article) => {
      if (category !== "all" && article.category !== category) return false;
      if (!needle) return true;
      return [
        article.title[language],
        article.summary[language],
        ...article.steps[language],
        ...article.keywords,
      ]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [category, debouncedQuery, language]);

  const selectedArticle = selectedId
    ? (HELP_ARTICLES.find((a) => a.id === selectedId) ?? null)
    : null;

  const related = useMemo(() => {
    if (!selectedArticle) return [];
    const same = HELP_ARTICLES.filter(
      (a) => a.category === selectedArticle.category && a.id !== selectedArticle.id,
    );
    const others = HELP_ARTICLES.filter(
      (a) => a.category !== selectedArticle.category && a.id !== selectedArticle.id,
    );
    return [...same, ...others].slice(0, 2);
  }, [selectedArticle]);

  if (selectedArticle) {
    return (
      <HelpArticleView
        organizationSlug={organizationSlug}
        article={selectedArticle}
        category={HELP_CATEGORIES.find((c) => c.id === selectedArticle.category)}
        related={related}
        onBack={() => setSelectedId(null)}
        onSelectArticle={setSelectedId}
        onOpenTicket={() => onOpenTicket(selectedArticle.category)}
      />
    );
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-paper">
      <div className="flex flex-col gap-3 border-b border-line p-3 sm:p-4">
        <div className="relative w-full sm:max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-soft"
            aria-hidden="true"
          />
          <input
            type="search"
            enterKeyHint="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("app.helpCenter.searchPlaceholder")}
            aria-label={t("app.helpCenter.searchPlaceholder")}
            className="h-9 w-full rounded-[10px] border border-line bg-surface/50 pl-9 pr-9 text-sm text-ink placeholder:text-ink-soft/80 transition-colors focus:border-brand focus:bg-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label={t("app.helpCenter.clearSearch")}
              className="absolute right-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-md text-ink-soft hover:bg-surface hover:text-ink"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
          <button
            type="button"
            onClick={() => setCategory("all")}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
              category === "all"
                ? "border-brand bg-brand/10 text-brand-strong"
                : "border-line bg-paper text-ink-soft hover:border-ink/30 hover:text-ink",
            )}
          >
            {t("app.helpCenter.allCategories")}
          </button>
          {HELP_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={cn(
                "shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                category === cat.id
                  ? "border-brand bg-brand/10 text-brand-strong"
                  : "border-line bg-paper text-ink-soft hover:border-ink/30 hover:text-ink",
              )}
            >
              {cat.title[language]}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title={t("app.helpCenter.noMatch")}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setCategory("all");
                }}
                className={buttonStyles({ variant: "secondary", size: "sm" })}
              >
                {t("app.helpCenter.showAll")}
              </button>
              <button
                type="button"
                onClick={() => onOpenTicket(category === "all" ? "other" : category)}
                className={buttonStyles({ size: "sm" })}
              >
                {t("app.helpCenter.newTicket")}
              </button>
            </div>
          }
        />
      ) : (
        <ul className="grid grid-cols-1 gap-3.5 p-3.5 sm:grid-cols-2 sm:p-5">
          {filtered.map((article) => {
            const cat = HELP_CATEGORIES.find((c) => c.id === article.category);
            return (
              <li key={article.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(article.id)}
                  className="group flex h-full w-full flex-col justify-between rounded-xl border border-line bg-paper p-4 text-left transition-all hover:border-brand/50 hover:bg-surface/40"
                >
                  <div>
                    {cat && (
                      <span className="inline-flex rounded-md bg-surface px-2 py-0.5 text-[0.6875rem] font-medium text-ink-soft">
                        {cat.title[language]}
                      </span>
                    )}
                    <h3 className="mt-2.5 text-sm font-semibold leading-snug text-ink group-hover:text-brand-strong">
                      {article.title[language]}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-soft">
                      {article.summary[language]}
                    </p>
                  </div>
                  <span className="mt-3.5 inline-flex items-center gap-1 text-xs font-semibold text-brand-strong">
                    <span>{t("app.helpCenter.readGuide")}</span>
                    <ArrowRight
                      className="size-3.5 transition-transform motion-safe:group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
