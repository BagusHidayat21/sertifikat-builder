"use client";

import type { Route } from "next";
import { ChevronDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId } from "react";
import { PAGE_SIZE_OPTIONS, withParams } from "@/lib/utils/list-params";

const selectCls =
  "h-8 cursor-pointer appearance-none rounded-lg border border-line bg-paper pl-2 pr-6 text-xs font-medium tabular-nums text-ink transition-colors hover:border-ink/30 focus:border-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40";

interface RowsPerPageSelectProps {
  path: string;
  pageSize: number;
  params: Record<string, string | undefined>;
  label: string;
  ariaLabel: string;
  /** Hide visible text label for tight single-row mobile footers. */
  compact?: boolean;
}

/** Dropdown to switch rows per page (10 / 25 / 50 / 100) and reset to page 1. */
export function RowsPerPageSelect({
  path,
  pageSize,
  params,
  label,
  ariaLabel,
  compact = false,
}: RowsPerPageSelectProps) {
  const router = useRouter();
  const id = useId();

  return (
    <div className="flex shrink-0 items-center gap-1.5">
      {!compact && (
        <label htmlFor={id} className="whitespace-nowrap text-xs font-medium text-ink-soft">
          {label}
        </label>
      )}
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
          className={selectCls}
        >
          {PAGE_SIZE_OPTIONS.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-1.5 size-3.5 text-ink-soft"
          aria-hidden="true"
        />
      </div>
    </div>
  );
}

/** Builds page dropdown options without rendering thousands of `<option>` nodes on huge lists. */
function buildPageOptions(page: number, pages: number): number[] {
  if (pages <= 200) {
    return Array.from({ length: pages }, (_, i) => i + 1);
  }
  const set = new Set<number>();
  for (let i = 1; i <= Math.min(20, pages); i++) set.add(i);
  for (let i = Math.max(1, page - 20); i <= Math.min(pages, page + 20); i++) set.add(i);
  const step = pages <= 1000 ? 10 : pages <= 5000 ? 50 : 100;
  for (let i = step; i < pages; i += step) set.add(i);
  set.add(pages);
  return [...set].sort((a, b) => a - b);
}

interface PageSelectProps {
  path: string;
  page: number;
  pages: number;
  params: Record<string, string | undefined>;
  label?: string;
  ariaLabel: string;
  /** When true, option labels display `{p} / {pages}` (e.g. `1 / 12`) for compact mobile rows. */
  showTotal?: boolean;
}

/** Dropdown to jump directly to any page within `1..pages`. */
export function PageSelect({
  path,
  page,
  pages,
  params,
  label,
  ariaLabel,
  showTotal = false,
}: PageSelectProps) {
  const router = useRouter();
  const id = useId();

  if (pages <= 1) {
    if (!showTotal) return null;
    return (
      <span className="inline-flex h-8 items-center px-1.5 text-xs font-medium tabular-nums text-ink-soft">
        {page} / {pages}
      </span>
    );
  }

  const options = buildPageOptions(page, pages);

  return (
    <div className="flex shrink-0 items-center gap-1.5">
      {label && (
        <label htmlFor={id} className="whitespace-nowrap text-xs font-medium text-ink-soft">
          {label}
        </label>
      )}
      <div className="relative inline-flex items-center">
        <select
          id={id}
          aria-label={ariaLabel}
          value={page}
          onChange={(event) => {
            const target = Number.parseInt(event.target.value, 10);
            if (!Number.isFinite(target) || target === page) return;
            const href = `${path}${withParams(params, { page: target })}` as Route;
            router.push(href);
          }}
          className={selectCls}
        >
          {options.map((p) => (
            <option key={p} value={p}>
              {showTotal ? `${p} / ${pages}` : p}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-1.5 size-3.5 text-ink-soft"
          aria-hidden="true"
        />
      </div>
    </div>
  );
}
