"use client";

import { Check, ChevronDown, Search, X } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useLanguage } from "@/contexts/language";
import { CLIENT_SEARCH_DEBOUNCE_MS, useDebounce } from "@/hooks/useDebounce";
import { cn } from "@/lib/utils";

export interface FilterOption {
  value: string;
  label: string;
  count?: number;
}

interface FilterComboboxProps {
  /** Form field name submitted in the URL search params. */
  name: string;
  /** Accessible label for screen readers. */
  label: string;
  /** Currently active option value ("" for "All"). */
  value: string;
  /** Label shown when `value` is "". */
  allLabel: string;
  options: FilterOption[];
  searchPlaceholder: string;
  emptyLabel: string;
  /** Horizontal alignment of the dropdown popover. */
  align?: "left" | "right";
  className?: string;
}

/**
 * Scrollable, searchable filter dropdown that integrates with `ListSearchForm` via a hidden input.
 * Supports large option lists with `max-h-64 overflow-y-auto` and inline search when > 6 items.
 */
export function FilterCombobox({
  name,
  label,
  value,
  allLabel,
  options,
  searchPlaceholder,
  emptyLabel,
  align = "left",
  className,
}: FilterComboboxProps) {
  const listId = useId();
  const { t } = useLanguage();
  const rootRef = useRef<HTMLDivElement>(null);
  const hiddenRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounce(query, CLIENT_SEARCH_DEBOUNCE_MS);

  const selectedLabel = useMemo(() => {
    if (!value) return allLabel;
    return options.find((opt) => opt.value === value)?.label ?? value;
  }, [allLabel, options, value]);

  const filtered = useMemo(() => {
    const needle = debouncedQuery.trim().toLowerCase();
    if (!needle) return options;
    return options.filter((opt) => opt.label.toLowerCase().includes(needle));
  }, [debouncedQuery, options]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (open && options.length > 6) {
      searchRef.current?.focus();
    }
  }, [open, options.length]);

  function pick(nextValue: string) {
    setOpen(false);
    setQuery("");
    const input = hiddenRef.current;
    if (!input) return;
    if (input.value === nextValue) return;
    input.value = nextValue;
    input.form?.requestSubmit();
  }

  return (
    <div ref={rootRef} className={cn("relative min-w-0", className)}>
      <input ref={hiddenRef} type="hidden" name={name} defaultValue={value} key={value} />
      <button
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          "flex h-9 w-full min-w-0 items-center justify-between gap-2 overflow-hidden rounded-[10px] border bg-paper px-3 text-left text-sm transition-colors hover:border-ink/30 focus:border-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40",
          value
            ? "border-brand/50 bg-brand/[0.04] font-medium text-ink"
            : "border-line text-ink-soft",
        )}
      >
        <span className="min-w-0 flex-1 truncate">{selectedLabel}</span>
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "size-4 shrink-0 text-ink-soft transition-transform motion-reduce:transition-none",
            open && "rotate-180",
          )}
        />
      </button>

      {open && (
        <div
          className={cn(
            "absolute top-full z-30 mt-1.5 w-full min-w-0 max-w-[calc(100vw-2.5rem)] rounded-xl border border-line bg-paper shadow-lg sm:min-w-[16rem]",
            align === "right" ? "right-0" : "left-0",
          )}
        >
          {options.length > 6 && (
            <div className="border-b border-line p-2">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-soft"
                  aria-hidden="true"
                />
                <input
                  ref={searchRef}
                  type="search"
                  value={query}
                  onChange={(e) => {
                    e.stopPropagation();
                    setQuery(e.target.value);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      e.stopPropagation();
                    }
                  }}
                  placeholder={searchPlaceholder}
                  className="h-8 w-full rounded-lg border border-line bg-surface pl-8 pr-7 text-xs text-ink placeholder:text-ink-soft/80 focus:border-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 [&::-webkit-search-cancel-button]:hidden"
                />
                {query.length > 0 && (
                  <button
                    type="button"
                    aria-label={t("app.list.clearSearch")}
                    onClick={(e) => {
                      e.stopPropagation();
                      setQuery("");
                      searchRef.current?.focus();
                    }}
                    className="absolute right-1 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded text-ink-soft transition-colors hover:bg-paper hover:text-ink"
                  >
                    <X className="size-3" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          )}

          <div
            id={listId}
            role="listbox"
            aria-label={label}
            className="max-h-64 overflow-y-auto overscroll-contain p-1"
          >
            {!debouncedQuery.trim() && (
              <button
                type="button"
                role="option"
                aria-selected={!value}
                onClick={() => pick("")}
                className={cn(
                  "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors",
                  !value
                    ? "bg-brand/10 font-semibold text-brand-strong"
                    : "text-ink hover:bg-surface",
                )}
              >
                <span className="truncate">{allLabel}</span>
                {!value && <Check className="size-4 shrink-0" aria-hidden="true" />}
              </button>
            )}

            {filtered.length === 0 ? (
              <p className="px-3 py-4 text-center text-xs text-ink-soft">{emptyLabel}</p>
            ) : (
              filtered.map((opt) => {
                const active = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => pick(opt.value)}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors",
                      active
                        ? "bg-brand/10 font-semibold text-brand-strong"
                        : "text-ink hover:bg-surface",
                    )}
                  >
                    <span className="min-w-0 truncate">{opt.label}</span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      {typeof opt.count === "number" && (
                        <span className="rounded-full bg-surface px-1.5 py-0.5 text-xs tabular-nums text-ink-soft">
                          {opt.count}
                        </span>
                      )}
                      {active && <Check className="size-4 shrink-0" aria-hidden="true" />}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
