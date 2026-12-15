"use client";

import type { Route } from "next";
import { Search } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { type FormEvent, type ReactNode, useCallback, useEffect, useRef } from "react";

const DEFAULT_DEBOUNCE_MS = 350;

interface ListSearchFormProps {
  q: string;
  placeholder: string;
  submitLabel: string;
  keep: Record<string, string | undefined>;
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
  keep,
  debounceMs = DEFAULT_DEBOUNCE_MS,
  children,
}: ListSearchFormProps) {
  const router = useRouter();
  const pathname = usePathname();
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  return (
    <form
      ref={formRef}
      role="search"
      onChange={handleFormChange}
      onSubmit={handleSubmit}
      className="flex flex-col gap-2 border-b border-line px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:px-5"
    >
      <label className="relative w-full min-w-0 sm:min-w-[13rem] sm:flex-1">
        <span className="sr-only">{placeholder}</span>
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-soft"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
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
        className="h-10 w-full shrink-0 rounded-[10px] border border-line bg-paper px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface sm:w-auto"
      >
        {submitLabel}
      </button>
    </form>
  );
}
