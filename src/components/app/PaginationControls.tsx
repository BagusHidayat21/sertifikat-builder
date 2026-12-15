"use client";

import type { Route } from "next";
import { ChevronDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useId, useState } from "react";
import { PAGE_SIZE_OPTIONS, withParams } from "@/lib/utils/list-params";

interface RowsPerPageSelectProps {
  path: string;
  pageSize: number;
  params: Record<string, string | undefined>;
  label: string;
  ariaLabel: string;
}

/** Dropdown to switch rows per page (10 / 25 / 50 / 100) and reset to page 1. */
export function RowsPerPageSelect({
  path,
  pageSize,
  params,
  label,
  ariaLabel,
}: RowsPerPageSelectProps) {
  const router = useRouter();
  const id = useId();

  return (
    <div className="flex items-center gap-2">
      <label
        htmlFor={id}
        className="whitespace-nowrap text-xs font-medium text-ink-soft sm:text-sm"
      >
        {label}
      </label>
      <div className="relative inline-flex items-center">
        <select
          id={id}
          aria-label={ariaLabel}
          value={pageSize}
          onChange={(event) => {
            const nextSize = Number.parseInt(event.target.value, 10);
            const href = `${path}${withParams(params, { page: 1, perPage: nextSize })}` as Route;
            router.push(href);
          }}
          className="h-9 cursor-pointer appearance-none rounded-lg border border-line bg-paper pl-2.5 pr-7 text-sm font-medium tabular-nums text-ink transition-colors hover:border-ink/30 focus:border-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
        >
          {PAGE_SIZE_OPTIONS.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-2 size-3.5 text-ink-soft"
          aria-hidden="true"
        />
      </div>
    </div>
  );
}

interface JumpToPageFormProps {
  path: string;
  page: number;
  pages: number;
  params: Record<string, string | undefined>;
  label: string;
  ariaLabel: string;
  goLabel: string;
}

/** Compact numeric input + button to jump directly to any page within `1..pages`. */
export function JumpToPageForm({
  path,
  page,
  pages,
  params,
  label,
  ariaLabel,
  goLabel,
}: JumpToPageFormProps) {
  const router = useRouter();
  const id = useId();
  const [value, setValue] = useState("");

  if (pages <= 1) return null;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = Number.parseInt(value.trim(), 10);
    if (!Number.isFinite(parsed)) return;
    const target = Math.min(Math.max(1, parsed), pages);
    setValue("");
    if (target === page) return;
    const href = `${path}${withParams(params, { page: target })}` as Route;
    router.push(href);
  }

  return (
    <form onSubmit={handleSubmit} className="flex items-center gap-1.5">
      <label
        htmlFor={id}
        className="whitespace-nowrap text-xs font-medium text-ink-soft sm:text-sm"
      >
        {label}
      </label>
      <input
        id={id}
        type="number"
        min={1}
        max={pages}
        inputMode="numeric"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder={String(page)}
        aria-label={ariaLabel}
        className="h-9 w-12 rounded-lg border border-line bg-paper px-1.5 text-center text-sm tabular-nums text-ink placeholder:text-ink-soft/70 hover:border-ink/30 focus:border-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 sm:w-14 sm:px-2 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
      <button
        type="submit"
        className="h-9 rounded-lg border border-line bg-paper px-2.5 text-xs font-semibold text-ink transition-colors hover:border-ink/30 hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 active:scale-[0.97] motion-reduce:active:scale-100"
      >
        {goLabel}
      </button>
    </form>
  );
}
