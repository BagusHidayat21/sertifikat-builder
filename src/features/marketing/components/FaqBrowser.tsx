"use client";

import { ArrowUpRight, Search, SearchX, X } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import { Container } from "@/components/site/Container";
import { CLIENT_SEARCH_DEBOUNCE_MS, useDebounce } from "@/hooks/useDebounce";
import { cn } from "@/lib/utils";
import { FaqList, type FaqListItem } from "./FaqList";
import { HeroKineticCanvas } from "./landing/HeroKineticCanvas";

export interface FaqBrowserGroup {
  id: string;
  title: string;
  intro: string;
  /** "5 questions", already translated. */
  count: string;
  /** Group icon, rendered on the server. */
  icon: ReactNode;
  items: FaqListItem[];
}

interface FaqBrowserProps {
  heroTitle: string;
  heroLead: string;
  groups: FaqBrowserGroup[];
  labels: {
    search: string;
    placeholder: string;
    clear: string;
    groupsNav: string;
    /** "{count} matching questions" and "No question matches “{term}”", with the slots kept. */
    count: string;
    empty: string;
  };
}

/** Lower case without accents, so "kata sandi" finds "Kata Sandi" and "e" finds "é". */
const normalize = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/**
 * Full /faq interactive experience matching the Hero & /search visual language:
 * 1) Asymmetric 12-col Hero stage on bg-paper with subtle Guilloché canvas, Hero-identical
 *    elevated search capsule on the left, and a compact Swiss topic directory on the right
 * 2) Sticky 4/8 split FAQ groups with indexed native <details> accordions and zero gradients
 */
export function FaqBrowser({ heroTitle, heroLead, groups, labels }: FaqBrowserProps) {
  const inputId = useId();
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounce(query, CLIENT_SEARCH_DEBOUNCE_MS);
  const words = normalize(debouncedQuery).split(/\s+/).filter(Boolean);
  const searching = words.length > 0;

  // A few dozen questions at most: filtering on every key press is cheap.
  const shown = searching
    ? groups
        .map((group) => ({
          ...group,
          items: group.items.filter((item) => {
            const text = normalize(`${item.question} ${item.answer}`);
            return words.every((word) => text.includes(word));
          }),
        }))
        .filter((group) => group.items.length > 0)
    : groups;
  const matches = shown.reduce((sum, group) => sum + group.items.length, 0);
  const matchedByGroup = new Map(shown.map((group) => [group.id, group.items.length]));

  return (
    <>
      {/* Top Hero Stage: Asymmetric 12-Col Layout Matching Hero & /search */}
      <section
        aria-labelledby="faq-hero-title"
        className="relative overflow-hidden border-b border-line bg-paper"
      >
        {/* Subtle interactive Guilloché wave field matching Hero & SearchHero */}
        <div className="pointer-events-none absolute inset-0 opacity-50" aria-hidden="true">
          <HeroKineticCanvas />
        </div>

        <Container className="relative z-10 py-10 sm:py-14 lg:py-16">
          <div className="grid grid-cols-1 items-end gap-8 lg:grid-cols-12 lg:gap-12">
            {/* Left 7 Cols: Editorial H1, Lead, Hero-Matching Elevated Search Capsule */}
            <div className="lg:col-span-7">
              <h1
                id="faq-hero-title"
                className="max-w-[16ch] text-balance text-[clamp(2.25rem,3.8vw,3.65rem)] font-bold leading-[1.03] tracking-[-0.04em] text-ink"
              >
                {heroTitle}
              </h1>

              <p className="mt-4 max-w-[48ch] text-pretty text-base leading-relaxed text-ink-soft sm:text-[1.0625rem]">
                {heroLead}
              </p>

              <div className="mt-7 w-full max-w-[560px]">
                <label htmlFor={inputId} className="sr-only">
                  {labels.search}
                </label>

                <div className="flex items-center gap-2 rounded-2xl border border-line bg-paper/95 p-1.5 shadow-[0_14px_34px_-18px_rgb(11_18_32/0.16),0_1px_3px_rgb(11_18_32/0.04)] backdrop-blur-md transition-[border-color,box-shadow] focus-within:border-brand/60 focus-within:ring-4 focus-within:ring-brand/10">
                  <div className="flex min-w-0 flex-1 items-center gap-2.5 pl-3">
                    <Search
                      className="size-4 shrink-0 text-ink-soft sm:size-[1.125rem]"
                      aria-hidden="true"
                    />
                    <input
                      id={inputId}
                      type="search"
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      placeholder={labels.placeholder}
                      autoComplete="off"
                      className="h-11 min-w-0 flex-1 bg-transparent text-sm text-ink placeholder:text-ink-soft/75 focus:outline-none sm:text-[0.9375rem] [&::-webkit-search-cancel-button]:hidden"
                    />
                  </div>

                  {query.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setQuery("")}
                      aria-label={labels.clear}
                      className="grid size-9 shrink-0 place-items-center rounded-xl text-ink-soft transition-colors hover:bg-surface hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
                    >
                      <X className="size-4" aria-hidden="true" />
                    </button>
                  )}
                </div>

                <p role="status" className="mt-3 min-h-5 pl-1 text-xs font-medium text-ink-soft sm:text-sm">
                  {searching &&
                    (matches > 0
                      ? labels.count.replace("{count}", String(matches))
                      : labels.empty.replace("{term}", debouncedQuery.trim()))}
                </p>
              </div>
            </div>

            {/* Right 5 Cols: Swiss Editorial Topic Directory (zero layout shift while searching) */}
            <nav aria-label={labels.groupsNav} className="lg:col-span-5">
              <div className="overflow-hidden rounded-2xl border border-line bg-paper/95 shadow-[0_14px_34px_-22px_rgb(11_18_32/0.12)] backdrop-blur-md">
                <ul className="divide-y divide-line">
                  {groups.map((group, idx) => {
                    const isRecipients = group.id === "recipients";
                    const liveCount = searching
                      ? (matchedByGroup.get(group.id) ?? 0)
                      : group.items.length;
                    const dimmed = searching && liveCount === 0;

                    return (
                      <li key={group.id}>
                        <a
                          href={`#${group.id}`}
                          onClick={dimmed ? () => setQuery("") : undefined}
                          className={cn(
                            "group flex items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-surface/75 sm:px-5",
                            dimmed && "opacity-45 hover:opacity-80",
                          )}
                        >
                          <span
                            className={cn(
                              "grid size-9 shrink-0 place-items-center rounded-xl [&_svg]:size-4",
                              isRecipients
                                ? "bg-verified/10 text-verified"
                                : "bg-brand/10 text-brand",
                            )}
                          >
                            {group.icon}
                          </span>

                          <div className="min-w-0 flex-1">
                            <p className="flex items-baseline gap-2 truncate text-sm font-semibold text-ink transition-colors group-hover:text-brand-strong">
                              <span
                                aria-hidden="true"
                                className="font-mono text-[0.6875rem] font-bold tabular-nums text-ink-soft"
                              >
                                {String(idx + 1).padStart(2, "0")}
                              </span>
                              <span className="truncate">{group.title}</span>
                            </p>
                            <p className="mt-0.5 truncate text-xs text-ink-soft">{group.intro}</p>
                          </div>

                          <span
                            className={cn(
                              "inline-flex shrink-0 items-center gap-1.5 font-mono text-xs font-semibold tabular-nums",
                              searching && liveCount > 0 ? "text-brand" : "text-ink-soft",
                            )}
                          >
                            <span>{String(liveCount).padStart(2, "0")}</span>
                            <ArrowUpRight
                              aria-hidden="true"
                              className="size-3.5 transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                            />
                          </span>
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </nav>
          </div>
        </Container>
      </section>

      {/* Main FAQ Groups Body: Clean Sticky 4/8 Split Ledgers */}
      <div className="bg-paper">
        <Container className="py-12 sm:py-16 lg:py-20">
          {shown.length > 0 ? (
            <div className="divide-y divide-line">
              {shown.map((group) => {
                const groupNumber = groups.findIndex((g) => g.id === group.id) + 1;
                const isRecipients = group.id === "recipients";

                return (
                  <section
                    key={group.id}
                    id={group.id}
                    aria-labelledby={`${group.id}-title`}
                    className="scroll-mt-24 py-10 first:pt-0 last:pb-0 lg:grid lg:grid-cols-12 lg:items-start lg:gap-12 lg:py-14"
                  >
                    <div className="mb-6 lg:sticky lg:top-[calc(var(--site-header-height)+2rem)] lg:col-span-4 lg:mb-0">
                      <div className="flex items-center gap-3">
                        <span
                          className={cn(
                            "grid size-9 shrink-0 place-items-center rounded-xl [&_svg]:size-4",
                            isRecipients
                              ? "bg-verified/10 text-verified"
                              : "bg-brand/10 text-brand",
                          )}
                        >
                          {group.icon}
                        </span>
                        <span className="font-mono text-xs font-medium tabular-nums text-ink-soft">
                          <span
                            className={cn(
                              "font-bold",
                              isRecipients ? "text-verified" : "text-brand",
                            )}
                          >
                            {String(groupNumber).padStart(2, "0")}
                          </span>
                          <span aria-hidden="true" className="mx-1.5 text-line">
                            ·
                          </span>
                          <span>{group.count}</span>
                        </span>
                      </div>

                      <h2
                        id={`${group.id}-title`}
                        className="mt-4 text-balance text-[1.5rem] font-bold leading-[1.12] tracking-[-0.03em] text-ink sm:text-[1.75rem]"
                      >
                        {group.title}
                      </h2>

                      <p className="mt-2.5 max-w-[34ch] text-sm leading-relaxed text-ink-soft sm:text-[0.9375rem]">
                        {group.intro}
                      </p>
                    </div>

                    {/* Remounted when searching starts or stops, so matches open and closed groups reset. */}
                    <div className="lg:col-span-8">
                      <FaqList
                        key={searching ? "search" : "all"}
                        items={group.items}
                        open={searching}
                      />
                    </div>
                  </section>
                );
              })}
            </div>
          ) : (
            <div className="mx-auto max-w-lg rounded-2xl border border-line bg-surface p-8 text-center">
              <span className="mx-auto grid size-11 place-items-center rounded-xl bg-paper text-ink-soft ring-1 ring-line">
                <SearchX className="size-5" aria-hidden="true" />
              </span>
              <p className="mt-4 text-base font-semibold text-ink">
                {labels.empty.replace("{term}", query.trim())}
              </p>
            </div>
          )}
        </Container>
      </div>
    </>
  );
}
