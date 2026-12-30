import { SearchX } from "lucide-react";
import { getT } from "@/contexts/language/server";

interface SearchAnswerProps {
  title: string;
  text: string;
  /** What the visitor searched for, shown back so a typo is easy to spot. */
  term: string;
}

/**
 * Compact inline editorial feedback panel rendered directly under the lookup capsule on /search
 * whenever a query finds no matching certificate: echoes the exact term in mono so typos jump out.
 */
export async function SearchAnswer({ title, text, term }: SearchAnswerProps) {
  const t = await getT();
  return (
    <section
      aria-labelledby="search-answer"
      className="overflow-hidden rounded-2xl border border-line bg-paper/95 shadow-[0_14px_34px_-22px_rgb(11_18_32/0.16)] backdrop-blur-md"
    >
      <div
        aria-hidden="true"
        className="h-[2.5px] w-full bg-gradient-to-r from-warning/80 via-brand/35 to-transparent"
      />
      <div className="flex items-start gap-3.5 p-4 sm:p-5">
        <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-warning/10 text-warning">
          <SearchX className="size-4" aria-hidden="true" />
        </span>

        <div className="min-w-0 flex-1">
          <h2
            id="search-answer"
            className="text-[0.9375rem] font-bold leading-snug tracking-[-0.02em] text-ink sm:text-base"
          >
            {title}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-ink-soft sm:text-sm">{text}</p>
          <p className="mt-3 flex flex-wrap items-center gap-2 text-xs font-medium text-ink-soft">
            <span>{t("searchPage.answer.searched")}</span>
            <span className="break-all rounded-md bg-surface px-2 py-0.5 font-mono text-xs font-semibold text-ink ring-1 ring-line">
              {term}
            </span>
          </p>
        </div>
      </div>
    </section>
  );
}
