import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface SelectionBarProps {
  /** Accessible group label for the selection toolbar. */
  label: string;
  selectedCount: number;
  /** Left-most select-all-page checkbox + label. */
  selectControl: ReactNode;
  /** Selected count badge and optional "Select all matching" trigger. */
  meta?: ReactNode;
  /** Bulk action buttons shown on the right (full-width balanced row on mobile). */
  actions?: ReactNode;
}

/**
 * Reusable bulk-selection bar for list tables: checkbox & selection metadata sit on the left,
 * bulk actions align symmetrically to the right on tablet/desktop (md+) and fill width evenly on mobile.
 */
export function SelectionBar({
  label,
  selectedCount,
  selectControl,
  meta,
  actions,
}: SelectionBarProps) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        "flex flex-col gap-2.5 border-b border-line px-4 py-2.5 text-sm sm:px-5 md:flex-row md:items-center md:justify-between",
        selectedCount > 0 && "bg-brand/5",
      )}
    >
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5">
        {selectControl}
        {selectedCount > 0 && meta}
      </div>

      {selectedCount > 0 && actions && (
        <div className="flex w-full flex-wrap items-center gap-2 [&>*]:flex-1 md:w-auto md:shrink-0 md:flex-nowrap md:[&>*]:flex-none">
          {actions}
        </div>
      )}
    </div>
  );
}
