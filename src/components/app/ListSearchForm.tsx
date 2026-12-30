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
  useId,
  useRef,
  useState,
  useTransition,
} from "react";

import { SEARCH_DEBOUNCE_MS } from "@/hooks/useDebounce";

interface ToolbarGridClasses {
  form: string;
  search: string;
  filterAt: (index: number) => string;
  actions: string;
}

/** Adaptive full-width CSS Grid layout per filter count so zero dead space appears across breakpoints. */
function getToolbarGridClasses(filterCount: number, showReset: boolean): ToolbarGridClasses {
  if (filterCount === 0) {
    return {
      form: "flex items-center gap-2 border-b border-line px-3 py-2.5 sm:px-4",
      search: "relative min-w-0 flex-1",
      filterAt: () => "",
      actions: "flex shrink-0 items-center gap-2",
    };
  }
  if (filterCount === 1) {
    return {
      form: "grid grid-cols-2 gap-2 border-b border-line px-3 py-2.5 sm:flex sm:flex-nowrap sm:items-center sm:px-4",
      search: "relative col-span-2 min-w-0 sm:min-w-[13rem] sm:flex-1",
      filterAt: () => "col-span-2 min-w-0 sm:w-52 sm:shrink-0",
      actions: "col-span-2 flex items-center justify-end gap-2 sm:w-auto sm:shrink-0",
    };
  }
  if (filterCount === 2) {
    return {
      form: "grid grid-cols-2 gap-2 border-b border-line px-3 py-2.5 sm:grid-cols-6 sm:items-center sm:px-4 lg:flex lg:flex-nowrap",
      search: "relative col-span-2 min-w-0 sm:col-span-6 lg:min-w-[14rem] lg:flex-1",
      filterAt: () =>
        showReset
          ? "col-span-1 min-w-0 sm:col-span-2 lg:w-44 xl:w-48 lg:shrink-0"
          : "col-span-1 min-w-0 sm:col-span-3 lg:w-48 xl:w-52 lg:shrink-0",
      actions:
        "col-span-2 flex items-center justify-end gap-2 sm:col-span-2 lg:w-auto lg:shrink-0",
    };
  }
  if (filterCount === 3) {
    return {
      form: "grid grid-cols-2 gap-2 border-b border-line px-3 py-2.5 sm:grid-cols-6 sm:items-center sm:px-4 xl:flex xl:flex-nowrap",
      search: "relative col-span-2 min-w-0 sm:col-span-6 xl:min-w-[11rem] xl:flex-1",
      filterAt: (index) => {
        if (index === 0) return "col-span-1 min-w-0 sm:col-span-2 xl:w-40 2xl:w-48 xl:shrink-0";
        if (index === 1) return "col-span-1 min-w-0 sm:col-span-2 xl:w-36 2xl:w-44 xl:shrink-0";
        return "col-span-2 min-w-0 sm:col-span-2 xl:w-36 2xl:w-40 xl:shrink-0";
      },
      actions:
        "col-span-2 flex items-center justify-end gap-2 sm:col-span-6 xl:w-auto xl:shrink-0",
    };
  }
  return {
    form: "grid grid-cols-2 gap-2 border-b border-line px-3 py-2.5 sm:grid-cols-6 sm:items-center sm:px-4 xl:grid-cols-12",
    search: "relative col-span-2 min-w-0 sm:col-span-6 xl:col-span-4",
    filterAt: () => "col-span-1 min-w-0 sm:col-span-2 xl:col-span-2",
    actions: "col-span-2 flex items-center justify-end gap-2 sm:col-span-6 xl:col-span-2",
  };
}

interface ListSearchFormProps {
  q: string;
  placeholder: string;
  paramName?: string;
  clearLabel: string;
  resetLabel: string;
  keep: Record<string, string | undefined>;
  hasActiveFilters?: boolean;
  resetHref?: string;
  debounceMs?: number;
  singleRow?: boolean;
  children?: ReactNode;
}

/**
 * Client island for `ListSearch`: updates URL search params automatically as the user types
 * (debounced so the server is not hit on every keystroke) or changes filter selects, without
 * requiring a submit button. Pressing Enter still submits immediately, and plain GET works without JS.
 */
export function ListSearchForm({
  q,
  placeholder,
  paramName = "q",
  clearLabel,
  resetLabel,
  keep,
  hasActiveFilters = false,
  resetHref,
  debounceMs = SEARCH_DEBOUNCE_MS,
  singleRow = false,
  children,
}: ListSearchFormProps) {
  const inputId = useId();
  const router = useRouter();
  const pathname = usePathname();
  const [, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isComposingRef = useRef(false);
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
  // without overwriting active typing or a pending debounced update.
  useEffect(() => {
    const input = inputRef.current;
    if (input && document.activeElement !== input && timerRef.current === null && input.value !== q) {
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
    startTransition(() => {
      router.replace(href as Route, { scroll: false });
    });
  }, [pathname, router, startTransition]);

  const scheduleNavigate = useCallback(() => {
    cancelPending();
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      navigateFromForm();
    }, debounceMs);
  }, [cancelPending, debounceMs, navigateFromForm]);

  function handleFormChange(event: FormEvent<HTMLFormElement>) {
    const target = event.target;
    if (target === inputRef.current && target instanceof HTMLInputElement) {
      setDraftState({ syncedQ: q, hasText: target.value.trim().length > 0 });
      cancelPending();
      if (!isComposingRef.current) {
        scheduleNavigate();
      }
      return;
    }
    // Ignore nested search inputs inside child filter popovers (e.g. FilterCombobox option search).
    if (
      target instanceof HTMLInputElement &&
      (target.type === "search" || target.type === "text")
    ) {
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
  const grid: ToolbarGridClasses = singleRow
    ? {
        form: "flex items-center gap-2 border-b border-line px-3 py-2.5 sm:px-4",
        search: "relative min-w-0 flex-1",
        filterAt: () => "shrink-0",
        actions: "hidden shrink-0 items-center gap-2 sm:flex",
      }
    : getToolbarGridClasses(filterItems.length, showReset);

  return (
    <form
      ref={formRef}
      role="search"
      onChange={handleFormChange}
      onSubmit={handleSubmit}
      className={grid.form}
    >
      <div className={grid.search}>
        <label className="sr-only" htmlFor={inputId}>
          {placeholder}
        </label>
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-soft"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          id={inputId}
          type="search"
          name={paramName}
          enterKeyHint="search"
          defaultValue={q}
          placeholder={placeholder}
          maxLength={100}
          onCompositionStart={() => {
            isComposingRef.current = true;
            cancelPending();
          }}
          onCompositionEnd={() => {
            isComposingRef.current = false;
            scheduleNavigate();
          }}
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
      {showReset && resetHref && (
        <div className={grid.actions}>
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
        </div>
      )}
    </form>
  );
}
