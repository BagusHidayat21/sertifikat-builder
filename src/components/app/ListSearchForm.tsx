"use client";

import type { Route } from "next";
import Link from "next/link";
import { RotateCcw, Search, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import {
  Children,
  type FormEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

const DEFAULT_DEBOUNCE_MS = 350;

interface ToolbarGridClasses {
  form: string;
  search: string;
  filterAt: (index: number) => string;
  actions: string;
}

/** Adaptive full-width CSS Grid layout per filter count so zero dead space appears across breakpoints. */
function getToolbarGridClasses(filterCount: number): ToolbarGridClasses {
  if (filterCount === 0) {
    return {
      form: "grid grid-cols-1 gap-2 border-b border-line px-3 py-2.5 sm:flex sm:items-center sm:px-4",
      search: "relative w-full min-w-0 sm:min-w-[13rem] sm:flex-1",
      filterAt: () => "",
      actions:
        "flex w-full items-center gap-2 [&>*]:flex-1 sm:w-auto sm:shrink-0 sm:[&>*]:flex-none",
    };
  }
  if (filterCount === 1) {
    return {
      form: "grid grid-cols-2 gap-2 border-b border-line px-3 py-2.5 sm:grid-cols-12 sm:items-center sm:px-4 xl:flex xl:flex-nowrap",
      search: "relative col-span-2 min-w-0 sm:col-span-6 xl:min-w-[14rem] xl:flex-1",
      filterAt: () => "col-span-2 min-w-0 sm:col-span-4 xl:w-48 xl:shrink-0",
      actions:
        "col-span-2 flex items-center gap-2 [&>*]:flex-1 sm:col-span-2 xl:w-auto xl:shrink-0 xl:[&>*]:flex-none",
    };
  }
  if (filterCount === 2) {
    return {
      form: "grid grid-cols-2 gap-2 border-b border-line px-3 py-2.5 sm:grid-cols-6 sm:items-center sm:px-4 xl:flex xl:flex-nowrap",
      search: "relative col-span-2 min-w-0 sm:col-span-6 xl:min-w-[14rem] xl:flex-1",
      filterAt: () => "col-span-1 min-w-0 sm:col-span-2 xl:w-44 2xl:w-48 xl:shrink-0",
      actions:
        "col-span-2 flex items-center gap-2 [&>*]:flex-1 sm:col-span-2 xl:w-auto xl:shrink-0 xl:[&>*]:flex-none",
    };
  }
  if (filterCount === 3) {
    return {
      form: "grid grid-cols-2 gap-2 border-b border-line px-3 py-2.5 sm:grid-cols-6 sm:items-center sm:px-4 xl:flex xl:flex-nowrap",
      search: "relative col-span-2 min-w-0 sm:col-span-4 xl:min-w-[11rem] xl:flex-1",
      filterAt: (index) => {
        if (index === 0) return "col-span-1 min-w-0 sm:col-span-2 xl:w-40 2xl:w-48 xl:shrink-0";
        if (index === 1) return "col-span-1 min-w-0 sm:col-span-2 xl:w-36 2xl:w-44 xl:shrink-0";
        return "col-span-2 min-w-0 sm:col-span-2 xl:w-32 2xl:w-40 xl:shrink-0";
      },
      actions:
        "col-span-2 flex items-center gap-2 [&>*]:flex-1 sm:col-span-2 xl:w-auto xl:shrink-0 xl:[&>*]:flex-none",
    };
  }
  return {
    form: "grid grid-cols-2 gap-2 border-b border-line px-3 py-2.5 sm:grid-cols-6 sm:items-center sm:px-4 xl:grid-cols-12",
    search: "relative col-span-2 min-w-0 sm:col-span-6 xl:col-span-4",
    filterAt: () => "col-span-1 min-w-0 sm:col-span-2 xl:col-span-2",
    actions: "col-span-2 flex items-center gap-2 [&>*]:flex-1 sm:col-span-2 xl:col-span-2",
  };
}

interface ListSearchFormProps {
  q: string;
  placeholder: string;
  submitLabel: string;
  clearLabel: string;
  resetLabel: string;
  keep: Record<string, string | undefined>;
  hasActiveFilters?: boolean;
  resetHref?: string;
  debounceMs?: number;
  children?: ReactNode;
}

/**
 * Client island for `ListSearch`: updates URL search params automatically as the user types
 * (debounced so the server is not hit on every keystroke) or changes filter selects, without
 * requiring Enter. Pressing Enter still submits immediately, and plain GET works without JS.
 */
export function ListSearchForm({
  q,
  placeholder,
  submitLabel,
  clearLabel,
  resetLabel,
  keep,
  hasActiveFilters = false,
  resetHref,
  debounceMs = DEFAULT_DEBOUNCE_MS,
  children,
}: ListSearchFormProps) {
  const router = useRouter();
  const pathname = usePathname();
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [draftState, setDraftState] = useState<{ syncedQ: string; hasText: boolean }>({
    syncedQ: q,
    hasText: q.trim().length > 0,
  });
  const hasText = draftState.syncedQ === q ? draftState.hasText : q.trim().length > 0;

  const cancelPending = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => cancelPending, [cancelPending]);

  // Keep the input synced when the URL query changes externally (e.g. "Reset filter" link),
  // without interfering while the user is actively typing.
  useEffect(() => {
    const input = inputRef.current;
    if (input && document.activeElement !== input && input.value !== q) {
      input.value = q;
    }
  }, [q]);

  const navigateFromForm = useCallback(() => {
    const form = formRef.current;
    if (!form) return;

    const next = new URLSearchParams();
    for (const [key, rawValue] of new FormData(form).entries()) {
      if (typeof rawValue !== "string") continue;
      const value = rawValue.trim();
      if (value) next.set(key, value);
    }

    const nextQuery = next.toString();
    const current = new URLSearchParams(window.location.search);
    current.delete("page");
    if (nextQuery === current.toString()) return;

    const href = nextQuery ? `${pathname}?${nextQuery}` : pathname;
    router.replace(href as Route, { scroll: false });
  }, [pathname, router]);

  const scheduleNavigate = useCallback(() => {
    cancelPending();
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      navigateFromForm();
    }, debounceMs);
  }, [cancelPending, debounceMs, navigateFromForm]);

  function handleFormChange(event: FormEvent<HTMLFormElement>) {
    const target = event.target;
    if (
      target instanceof HTMLInputElement &&
      (target.type === "search" || target.type === "text")
    ) {
      setDraftState({ syncedQ: q, hasText: target.value.trim().length > 0 });
      scheduleNavigate();
      return;
    }
    // Select dropdowns and other discrete filters apply immediately without Enter.
    cancelPending();
    navigateFromForm();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    cancelPending();
    navigateFromForm();
  }

  function handleClear() {
    cancelPending();
    if (inputRef.current) {
      inputRef.current.value = "";
      inputRef.current.focus();
    }
    setDraftState({ syncedQ: q, hasText: false });
    navigateFromForm();
  }

  const showReset = Boolean(resetHref && (hasActiveFilters || hasText));
  const filterItems = Children.toArray(children).filter(Boolean);
  const grid = getToolbarGridClasses(filterItems.length);

  return (
    <form
      ref={formRef}
      role="search"
      onChange={handleFormChange}
      onSubmit={handleSubmit}
      className={grid.form}
    >
      <div className={grid.search}>
        <label className="sr-only" htmlFor="list-search-input">
          {placeholder}
        </label>
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-soft"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          id="list-search-input"
          type="search"
          name="q"
          defaultValue={q}
          placeholder={placeholder}
          maxLength={100}
          className="h-9 w-full rounded-[10px] border border-line bg-paper pl-9 pr-9 text-sm text-ink transition-colors placeholder:text-ink-soft/80 hover:border-ink/30 focus:border-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 [&::-webkit-search-cancel-button]:hidden"
        />
        {hasText && (
          <button
            type="button"
            onClick={handleClear}
            aria-label={clearLabel}
            className="absolute right-1.5 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-md text-ink-soft transition-colors hover:bg-surface hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
      {Object.entries(keep).map(([name, value]) =>
        value ? <input key={name} type="hidden" name={name} value={value} /> : null,
      )}
      {filterItems.map((item, index) => (
        <div key={index} className={grid.filterAt(index)}>
          {item}
        </div>
      ))}
      <div className={grid.actions}>
        <button
          type="submit"
          className="h-9 shrink-0 whitespace-nowrap rounded-[10px] border border-line bg-paper px-3.5 text-sm font-semibold text-ink transition-colors hover:border-ink/30 hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 active:scale-[0.97] motion-reduce:active:scale-100"
        >
          {submitLabel}
        </button>
        {showReset && resetHref && (
          <Link
            href={resetHref as Route}
            onClick={() => {
              cancelPending();
              if (inputRef.current) inputRef.current.value = "";
              setDraftState({ syncedQ: q, hasText: false });
            }}
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] border border-line bg-paper px-3 text-sm font-medium text-ink-soft transition-colors hover:border-ink/30 hover:bg-surface hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            {resetLabel}
          </Link>
        )}
      </div>
    </form>
  );
}
