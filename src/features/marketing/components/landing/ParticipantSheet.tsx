import type { ReactNode } from "react";
import { FileSpreadsheet } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SpecimenRow } from "../../content";

export interface SheetLabels {
  file: string;
  name: string;
  email: string;
}

interface ParticipantSheetProps {
  labels: SheetLabels;
  rows: SpecimenRow[];
  /** Row whose certificate is currently shown. */
  activeIndex: number;
  /** Optional control shown at the right of the file name bar (the play/pause button). */
  action?: ReactNode;
}

/** A small "peserta.xlsx" preview: the highlighted row is the one printed on the certificate. */
export function ParticipantSheet({ labels, rows, activeIndex, action }: ParticipantSheetProps) {
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-paper text-left shadow-[0_12px_32px_-12px_rgb(14_42_71/0.35)]">
      <div className="flex items-center gap-2 border-b border-line bg-surface px-3 py-2">
        <FileSpreadsheet className="size-3.5 shrink-0 text-verified" aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate text-xs font-semibold text-ink">
          {labels.file}
        </span>
        {action}
      </div>
      <table className="w-full whitespace-nowrap text-[0.7rem] sm:text-xs">
        <thead>
          <tr className="text-ink-soft">
            <th
              scope="col"
              className="w-7 border-b border-line px-2 py-1.5 text-center font-medium"
            >
              #
            </th>
            <th scope="col" className="border-b border-line px-2 py-1.5 text-left font-medium">
              {labels.name}
            </th>
            <th
              scope="col"
              className="hidden border-b border-line px-2 py-1.5 text-left font-medium sm:table-cell"
            >
              {labels.email}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => {
            const active = index === activeIndex;
            return (
              <tr
                key={row.number}
                aria-current={active ? "true" : undefined}
                className={cn(
                  "transition-colors duration-300",
                  active ? "bg-brand/10 text-ink" : "text-ink-soft",
                )}
              >
                <td
                  className={cn(
                    "border-l-2 px-2 py-1.5 text-center tabular-nums",
                    active ? "border-brand-strong font-semibold" : "border-transparent",
                  )}
                >
                  {index + 1}
                </td>
                <td className={cn("px-2 py-1.5", active && "font-semibold")}>{row.name}</td>
                <td className="hidden px-2 py-1.5 sm:table-cell">{row.email}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
