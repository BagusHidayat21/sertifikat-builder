"use client";

import { Search, X } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import { useDebounce } from "@/hooks/useDebounce";
import { FaqList, type FaqListItem } from "./FaqList";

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
 * Every FAQ group with a search box above. Without JavaScript (or with an empty search) all
 * groups show, with cards that jump to each group; typing filters the questions as you go.
 */
export function FaqBrowser({ groups, labels }: FaqBrowserProps) {
  const inputId = useId();
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounce(query, 200);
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

  return (
    <>
      <div className="relative max-w-xl">
        <label htmlFor={inputId} className="sr-only">
          {labels.search}
        </label>
        <Search
          className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-soft"
          aria-hidden="true"
        />
        <input
          id={inputId}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={labels.placeholder}
          autoComplete="off"
          className="h-14 w-full rounded-2xl border border-line bg-paper pl-12 pr-12 text-base text-ink shadow-[0_12px_28px_-18px_rgb(14_42_71/0.35)] placeholder:text-ink-soft/80 focus:border-brand [&::-webkit-search-cancel-button]:hidden"
        />
        {searching && (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label={labels.clear}
            className="absolute right-2 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-xl text-ink-soft transition-colors hover:bg-surface hover:text-ink"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <p role="status" className="mt-4 min-h-6 text-sm text-ink-soft">
        {searching &&
          (matches > 0
            ? labels.count.replace("{count}", String(matches))
            : labels.empty.replace("{term}", query.trim()))}
      </p>

      {!searching && (
        <nav aria-label={labels.groupsNav} className="mt-6">
          <ul className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {groups.map((group) => (
              <li key={group.id}>
                <a
                  href={`#${group.id}`}
                  className="group flex h-full flex-col rounded-2xl border border-line bg-paper p-5 transition-colors hover:border-brand/50"
                >
                  <span className="grid size-10 place-items-center rounded-xl bg-brand/10 text-brand-strong [&_svg]:size-5">
                    {group.icon}
                  </span>
                  <span className="mt-4 font-semibold text-ink group-hover:text-brand-strong">
                    {group.title}
                  </span>
                  <span className="mt-1 text-sm leading-relaxed text-ink-soft">{group.intro}</span>
                  <span className="mt-4 text-sm font-semibold text-brand-strong">
                    {group.count}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <div className="mt-10 space-y-10 lg:mt-12 lg:space-y-14">
        {shown.map((group) => (
          <section
            key={group.id}
            id={group.id}
            aria-labelledby={`${group.id}-title`}
            className="scroll-mt-8 lg:grid lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.6fr)] lg:gap-12"
          >
            <div className="mb-6 lg:mb-0">
              <h2 id={`${group.id}-title`} className="text-2xl font-bold text-ink">
                {group.title}
              </h2>
              <p className="mt-2 leading-relaxed text-ink-soft">{group.intro}</p>
            </div>
            {/* Remounted when searching starts or stops, so matches open and closed groups reset. */}
            <FaqList key={searching ? "search" : "all"} items={group.items} open={searching} />
          </section>
        ))}
      </div>
    </>
  );
}
