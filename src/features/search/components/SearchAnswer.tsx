import { SearchX } from "lucide-react";
import { getT } from "@/contexts/language/server";

interface SearchAnswerProps {
  title: string;
  text: string;
  /** What the visitor searched for, shown back so a typo is easy to spot. */
  term: string;
}

/** The answer when a search finds nothing: plain, centred, with the search echoed back. */
export async function SearchAnswer({ title, text, term }: SearchAnswerProps) {
  const t = await getT();
  return (
    <section aria-labelledby="search-answer" className="mx-auto max-w-2xl text-center">
      <span className="mx-auto grid size-12 place-items-center rounded-full bg-ink/5 text-ink-soft">
        <SearchX className="size-6" aria-hidden="true" />
      </span>
      <h2 id="search-answer" className="mt-5 font-display text-2xl font-bold text-ink">
        {title}
      </h2>
      <p className="mx-auto mt-3 max-w-[56ch] leading-relaxed text-ink-soft">{text}</p>
      <p className="mt-5 text-sm text-ink-soft">
        {t("searchPage.answer.searched")}{" "}
        <span className="break-all rounded-md bg-surface px-2 py-1 font-medium text-ink ring-1 ring-line">
          {term}
        </span>
      </p>
    </section>
  );
}
