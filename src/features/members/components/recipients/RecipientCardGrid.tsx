import { Building2, Mail, MapPin } from "lucide-react";
import type { RecipientRow } from "../../server";
import { RecipientActions } from "./RecipientActions";
import { RecipientCheckbox } from "./RecipientSelection";
import type { RecipientView } from "./types";

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

interface RecipientCardGridProps {
  rows: RecipientRow[];
  slug: string;
  canDelete: boolean;
  toView: (row: RecipientRow) => RecipientView;
  certCountLabel: (count: number) => string;
}

/** Aesthetic contact-card grid for recipients (Server Component). */
export function RecipientCardGrid({
  rows,
  slug,
  canDelete,
  toView,
  certCountLabel,
}: RecipientCardGridProps) {
  return (
    <ul className="grid grid-cols-1 gap-3.5 p-3.5 sm:grid-cols-2 sm:gap-4 sm:p-5 xl:grid-cols-3 2xl:grid-cols-4">
      {rows.map((row) => (
        <li
          key={row.id}
          className="group flex min-w-0 flex-col rounded-xl border border-line bg-paper p-4 transition-all hover:border-ink/25 hover:shadow-[0_12px_32px_-20px_rgb(14_42_71/0.4)]"
        >
          <div className="flex items-start gap-3">
            <div className="flex shrink-0 items-center gap-2">
              <RecipientCheckbox id={row.id} name={row.name} />
              <span
                aria-hidden="true"
                className="grid size-10 place-items-center rounded-full bg-brand/10 text-xs font-bold text-brand-strong"
              >
                {initials(row.name) || "?"}
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-ink">{row.name}</p>
              {row.job && <p className="truncate text-xs text-ink-soft">{row.job}</p>}
            </div>
            <RecipientActions slug={slug} recipient={toView(row)} canDelete={canDelete} />
          </div>

          <div className="mt-3.5 space-y-1.5 text-xs text-ink-soft">
            {(row.email || row.phone) && (
              <p className="flex items-center gap-2 truncate">
                <Mail className="size-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{row.email ?? row.phone}</span>
              </p>
            )}
            {row.organization && (
              <p className="flex items-center gap-2 truncate">
                <Building2 className="size-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{row.organization}</span>
              </p>
            )}
            {row.city && (
              <p className="flex items-center gap-2 truncate">
                <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{row.city}</span>
              </p>
            )}
          </div>

          <div className="mt-auto flex items-center justify-between gap-2 border-t border-line/70 pt-3">
            <span className="inline-flex rounded-full bg-brand/10 px-2.5 py-0.5 text-[0.6875rem] font-semibold tabular-nums text-brand-strong">
              {certCountLabel(row.certificates)}
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}
