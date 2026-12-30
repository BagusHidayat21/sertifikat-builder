"use client";

import type { Route } from "next";
import Form from "next/form";
import { ArrowUpRight, Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";

import { SEARCH_DEBOUNCE_MS } from "@/hooks/useDebounce";

const MIN_QUERY_LENGTH = 2;

interface SearchHeroFormProps {
  defaultValue: string;
  labels: {
    formLabel: string;
    placeholder: string;
    submit: string;
    clear: string;
    hint: string;
  };
}

/**
 * Client island for `/search`: runs a debounced search automatically as the user types (when at
 * least 2 characters, or empty to reset), without requiring Enter. Still works as a plain GET form.
 * Mirrors the exact proportion and elevated tactile capsule of the landing Hero.
 */
export function SearchHeroForm({ defaultValue, labels }: SearchHeroFormProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isComposingRef = useRef(false);
  const [draftState, setDraftState] = useState<{ syncedQ: string; hasText: boolean }>({
    syncedQ: defaultValue,
    hasText: defaultValue.trim().length > 0,
  });
  const hasText =
    draftState.syncedQ === defaultValue ? draftState.hasText : defaultValue.trim().length > 0;

  const cancelPending = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => cancelPending, [cancelPending]);

  useEffect(() => {
    const input = inputRef.current;
    if (input && document.activeElement !== input && input.value !== defaultValue) {
      input.value = defaultValue;
    }
  }, [defaultValue]);

  const navigateWithQuery = useCallback(
    (raw: string) => {
      const trimmed = raw.trim();
      const current = (new URLSearchParams(window.location.search).get("q") ?? "").trim();
      if (trimmed === current) return;

      if (trimmed.length === 0) {
        if (current.length > 0) router.replace("/search" as Route, { scroll: false });
        return;
      }
      if (trimmed.length < MIN_QUERY_LENGTH) return;

      const params = new URLSearchParams({ q: trimmed });
      router.replace(`/search?${params.toString()}` as Route, { scroll: false });
    },
    [router],
  );

  const scheduleNavigate = useCallback(
    (value: string) => {
      cancelPending();
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        navigateWithQuery(value);
      }, SEARCH_DEBOUNCE_MS);
    },
    [cancelPending, navigateWithQuery],
  );

  function handleChange(value: string) {
    setDraftState({ syncedQ: defaultValue, hasText: value.trim().length > 0 });
    cancelPending();
    if (!isComposingRef.current) {
      scheduleNavigate(value);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    cancelPending();
    navigateWithQuery(inputRef.current?.value ?? "");
  }

  function handleClear() {
    cancelPending();
    if (inputRef.current) {
      inputRef.current.value = "";
      inputRef.current.focus();
    }
    setDraftState({ syncedQ: defaultValue, hasText: false });
    navigateWithQuery("");
  }

  return (
    <Form action="/search" onSubmit={handleSubmit} className="mt-7 w-full max-w-[540px]">
      <label htmlFor="search-query" className="sr-only">
        {labels.formLabel}
      </label>

      {/* Elevated Hero-sibling pure-white verification capsule */}
      <div className="flex items-center gap-2 rounded-2xl border border-line bg-paper/95 p-1.5 shadow-[0_18px_42px_-20px_rgb(11_18_32/0.18),0_1px_3px_rgb(11_18_32/0.05)] backdrop-blur-md transition-[border-color,box-shadow] focus-within:border-brand/60 focus-within:ring-4 focus-within:ring-brand/10">
        <div className="flex min-w-0 flex-1 items-center gap-2.5 pl-3">
          <Search className="size-4 shrink-0 text-ink-soft sm:size-[1.125rem]" aria-hidden="true" />
          <input
            ref={inputRef}
            id="search-query"
            name="q"
            type="search"
            defaultValue={defaultValue}
            onChange={(event) => handleChange(event.target.value)}
            onCompositionStart={() => {
              isComposingRef.current = true;
              cancelPending();
            }}
            onCompositionEnd={(event) => {
              isComposingRef.current = false;
              scheduleNavigate(event.currentTarget.value);
            }}
            minLength={MIN_QUERY_LENGTH}
            autoComplete="off"
            spellCheck={false}
            placeholder={labels.placeholder}
            aria-describedby="search-hint"
            className="h-11 min-w-0 flex-1 bg-transparent text-sm text-ink placeholder:text-ink-soft/75 focus:outline-none sm:text-[0.9375rem] [&::-webkit-search-cancel-button]:hidden"
          />
        </div>

        {hasText && (
          <button
            type="button"
            onClick={handleClear}
            aria-label={labels.clear}
            className="grid size-9 shrink-0 place-items-center rounded-xl text-ink-soft transition-colors hover:bg-surface hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        )}

        <button
          type="submit"
          className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-brand-strong px-4 text-sm font-semibold text-brand-on shadow-[0_2px_6px_rgb(var(--c-brand-strong)/0.28)] transition-[background-color,transform] duration-150 hover:bg-brand-strong/90 active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:ring-offset-1 focus-visible:ring-offset-paper sm:px-5"
        >
          {labels.submit}
          <ArrowUpRight className="size-4" aria-hidden="true" />
        </button>
      </div>

      <p id="search-hint" className="mt-2.5 pl-1 text-xs leading-relaxed text-ink-soft">
        {labels.hint}
      </p>
    </Form>
  );
}
