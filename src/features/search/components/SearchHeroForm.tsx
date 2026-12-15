"use client";

import type { Route } from "next";
import Form from "next/form";
import { Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { buttonStyles } from "@/components/site/button-styles";

const SEARCH_DEBOUNCE_MS = 400;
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
 */
export function SearchHeroForm({ defaultValue, labels }: SearchHeroFormProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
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

  function handleChange(value: string) {
    setDraftState({ syncedQ: defaultValue, hasText: value.trim().length > 0 });
    cancelPending();
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      navigateWithQuery(value);
    }, SEARCH_DEBOUNCE_MS);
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
    <Form action="/search" onSubmit={handleSubmit} className="mx-auto mt-7 max-w-2xl text-left">
      <label htmlFor="search-query" className="sr-only">
        {labels.formLabel}
      </label>
      {/* The frame shows focus for the whole field (ring), so the input itself needs no outline. */}
      <div className="flex items-center gap-2 rounded-2xl border border-line bg-paper p-2 pl-3 sm:pl-4 shadow-[0_1px_2px_rgb(14_42_71/0.06),0_12px_32px_-16px_rgb(14_42_71/0.25)] transition-colors focus-within:border-brand focus-within:ring-4 focus-within:ring-brand/15">
        <Search className="size-5 shrink-0 text-ink-soft" aria-hidden="true" />
        <input
          ref={inputRef}
          id="search-query"
          name="q"
          type="search"
          defaultValue={defaultValue}
          onChange={(event) => handleChange(event.target.value)}
          minLength={MIN_QUERY_LENGTH}
          autoComplete="off"
          spellCheck={false}
          placeholder={labels.placeholder}
          aria-describedby="search-hint"
          className="h-12 min-w-0 flex-1 bg-transparent text-base text-ink placeholder:text-ink-soft/80 focus:outline-none sm:text-lg [&::-webkit-search-cancel-button]:hidden"
        />
        {hasText && (
          <button
            type="button"
            onClick={handleClear}
            aria-label={labels.clear}
            className="grid size-9 shrink-0 place-items-center rounded-lg text-ink-soft transition-colors hover:bg-surface hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        )}
        <button
          type="submit"
          className={buttonStyles({ size: "lg", className: "px-3.5 text-sm sm:px-7 sm:text-base" })}
        >
          {labels.submit}
        </button>
      </div>
      <p id="search-hint" className="mt-3 text-center text-sm text-ink-soft">
        {labels.hint}
      </p>
    </Form>
  );
}
