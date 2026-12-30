import { cn } from "@/lib/utils";
import type {
  CertificateEmailFilter,
  CertificateSort,
  CertificateStatus,
} from "../../server";

export interface FilterDraftValues {
  batch: string;
  template: string;
  status: CertificateStatus | "";
  email: CertificateEmailFilter | "";
  retention: string;
  dateFrom: string;
  dateTo: string;
  sort: CertificateSort | "";
}

export const EMPTY_DRAFT: FilterDraftValues = {
  batch: "",
  template: "",
  status: "",
  email: "",
  retention: "",
  dateFrom: "",
  dateTo: "",
  sort: "",
};

function toIsoLocal(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function presetRange(preset: "7d" | "30d" | "month" | "year"): { from: string; to: string } {
  const now = new Date();
  const to = toIsoLocal(now);
  if (preset === "7d") {
    const start = new Date(now);
    start.setDate(now.getDate() - 6);
    return { from: toIsoLocal(start), to };
  }
  if (preset === "30d") {
    const start = new Date(now);
    start.setDate(now.getDate() - 29);
    return { from: toIsoLocal(start), to };
  }
  if (preset === "month") {
    return { from: toIsoLocal(new Date(now.getFullYear(), now.getMonth(), 1)), to };
  }
  return { from: toIsoLocal(new Date(now.getFullYear(), 0, 1)), to };
}

export function SegmentedPills<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (next: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <button
            key={opt.value || "__all__"}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.value)}
            className={cn(
              "inline-flex min-h-9 max-w-full items-center justify-center rounded-[10px] border px-3 py-1.5 text-xs font-semibold leading-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 sm:text-[0.8125rem]",
              active
                ? "border-brand bg-brand/10 text-brand-strong"
                : "border-line bg-paper text-ink-soft hover:border-ink/30 hover:bg-surface hover:text-ink",
            )}
          >
            <span className="break-words text-center">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

const DATE_PRESETS = [
  ["7d", "app.certs.filter.preset7d"],
  ["30d", "app.certs.filter.preset30d"],
  ["month", "app.certs.filter.presetMonth"],
  ["year", "app.certs.filter.presetYear"],
] as const;

export function DateRangeFilterSection({
  dateFrom,
  dateTo,
  fieldClassName,
  labels,
  onPreset,
  onChangeFrom,
  onChangeTo,
}: {
  dateFrom: string;
  dateTo: string;
  fieldClassName: string;
  labels: {
    title: string;
    from: string;
    to: string;
    presets: Record<"7d" | "30d" | "month" | "year", string>;
  };
  onPreset: (preset: "7d" | "30d" | "month" | "year") => void;
  onChangeFrom: (value: string) => void;
  onChangeTo: (value: string) => void;
}) {
  return (
    <div className="space-y-2.5">
      <span className="block text-sm font-medium text-ink">{labels.title}</span>
      <div className="flex flex-wrap gap-1.5">
        {DATE_PRESETS.map(([key]) => (
          <button
            key={key}
            type="button"
            onClick={() => onPreset(key)}
            className="rounded-full border border-line bg-surface/60 px-2.5 py-1 text-xs font-medium text-ink-soft transition-colors hover:border-brand/40 hover:bg-brand/5 hover:text-brand-strong"
          >
            {labels.presets[key]}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div className="min-w-0 space-y-1">
          <label htmlFor="cf-date-from" className="block text-xs text-ink-soft">
            {labels.from}
          </label>
          <input
            id="cf-date-from"
            type="date"
            value={dateFrom}
            max={dateTo || undefined}
            onChange={(e) => onChangeFrom(e.target.value)}
            className={cn(fieldClassName, "min-w-0 max-w-full")}
          />
        </div>
        <div className="min-w-0 space-y-1">
          <label htmlFor="cf-date-to" className="block text-xs text-ink-soft">
            {labels.to}
          </label>
          <input
            id="cf-date-to"
            type="date"
            value={dateTo}
            min={dateFrom || undefined}
            onChange={(e) => onChangeTo(e.target.value)}
            className={cn(fieldClassName, "min-w-0 max-w-full")}
          />
        </div>
      </div>
    </div>
  );
}
