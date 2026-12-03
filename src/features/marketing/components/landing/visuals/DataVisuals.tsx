import { ArrowRight, Check, FileSpreadsheet } from "lucide-react";
import { getT } from "@/contexts/language/server";
import { specimenRows } from "../../../content";
import { Window } from "./Window";

/** Import: columns of the participant file matched to certificate fields. */
export async function ImportVisual() {
  const t = await getT();
  const pairs = [
    [t("landing.specimen.columnName"), t("landing.visual.fieldName")],
    [t("landing.specimen.columnEmail"), t("landing.visual.fieldEmail")],
    [t("landing.visual.date"), t("landing.visual.fieldDate")],
  ];

  return (
    <Window
      title={t("landing.specimen.file")}
      aside={<FileSpreadsheet className="size-4 text-verified" />}
    >
      <div className="p-4 text-sm sm:p-6">
        <div className="grid grid-cols-[minmax(0,1fr)_1.5rem_minmax(0,1fr)] gap-x-3 pb-2 text-xs font-semibold text-ink-soft">
          <span>{t("landing.visual.column")}</span>
          <span />
          <span>{t("landing.visual.field")}</span>
        </div>
        <ul className="space-y-2.5">
          {pairs.map(([column, field]) => (
            <li
              key={column}
              className="grid grid-cols-[minmax(0,1fr)_1.5rem_minmax(0,1fr)] items-center gap-x-3"
            >
              <span className="truncate rounded-lg border border-line bg-surface px-3 py-2 font-medium text-ink">
                {column}
              </span>
              <ArrowRight className="size-4 text-ink-soft" />
              <span className="flex items-center justify-between gap-2 rounded-lg border border-verified/40 bg-verified/5 px-3 py-2 font-medium text-ink">
                <span className="truncate">{field}</span>
                <Check className="size-4 shrink-0 text-verified" strokeWidth={3} />
              </span>
            </li>
          ))}
        </ul>
      </div>
    </Window>
  );
}

/** Bulk generate: the run finished, each participant with a numbered certificate. */
export async function GenerateVisual() {
  const t = await getT();
  const rows = specimenRows.slice(0, 4);

  return (
    <Window title={t("landing.visual.generating")}>
      <div className="p-4 sm:p-6">
        <div className="flex items-center justify-between text-sm">
          <span className="font-semibold text-ink">{t("landing.specimen.title")}</span>
          <span className="inline-flex items-center gap-1 font-semibold text-verified">
            <Check className="size-4" strokeWidth={3} />
            {t("landing.visual.done")}
          </span>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface">
          <div className="h-full w-full rounded-full bg-verified" />
        </div>
        <ul className="mt-5 divide-y divide-line rounded-xl border border-line">
          {rows.map((row) => (
            <li key={row.number} className="flex items-center gap-3 px-3 py-2.5 text-sm">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-verified/10 text-verified">
                <Check className="size-3.5" strokeWidth={3} />
              </span>
              <span className="min-w-0 flex-1 truncate font-medium text-ink">{row.name}</span>
              <span className="hidden tabular-nums text-ink-soft sm:inline">{row.number}</span>
            </li>
          ))}
        </ul>
      </div>
    </Window>
  );
}
