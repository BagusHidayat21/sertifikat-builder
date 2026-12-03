import { Search } from "lucide-react";
import type { ReactNode } from "react";
import { getT } from "@/contexts/language/server";

interface ListSearchProps {
  /** Current search text. */
  q: string;
  placeholder: string;
  /** Hidden fields to keep (filters). */
  keep?: Record<string, string | undefined>;
  /** Filters or buttons next to the search box. */
  children?: ReactNode;
}

/**
 * Search box of a list: a GET form, so the search lands in the URL (?q=), survives a reload and
 * works without JavaScript. Submitting starts again at page 1.
 */
export async function ListSearch({ q, placeholder, keep = {}, children }: ListSearchProps) {
  const t = await getT();
  return (
    <form
      role="search"
      className="flex flex-col gap-2 border-b border-line px-5 py-3 sm:flex-row sm:items-center"
    >
      <label className="relative min-w-0 flex-1">
        <span className="sr-only">{placeholder}</span>
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-soft"
          aria-hidden="true"
        />
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder={placeholder}
          maxLength={100}
          className="h-10 w-full rounded-[10px] border border-line bg-paper pl-9 pr-3 text-sm text-ink placeholder:text-ink-soft/80 hover:border-ink/30 focus:border-brand"
        />
      </label>
      {Object.entries(keep).map(([name, value]) =>
        value ? <input key={name} type="hidden" name={name} value={value} /> : null,
      )}
      {children}
      <button
        type="submit"
        className="h-10 shrink-0 rounded-[10px] border border-line bg-paper px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface"
      >
        {t("app.list.search")}
      </button>
    </form>
  );
}
