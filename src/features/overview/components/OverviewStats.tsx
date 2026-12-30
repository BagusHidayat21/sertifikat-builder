import type { LucideIcon } from "lucide-react";
import { FileBadge, LayoutTemplate, Users, UsersRound } from "lucide-react";
import { getLanguage, getT } from "@/contexts/language/server";
import { formatNumber } from "@/lib/i18n/format";
import { cn } from "@/lib/utils";
import type { OverviewCounts } from "../service";

interface Stat {
  label: string;
  value: string;
  note?: string;
  icon: LucideIcon;
}

/** Four real numbers of the organization in one panel, separated by rules. */
export async function OverviewStats({ counts }: { counts: OverviewCounts }) {
  const [t, language] = await Promise.all([getT(), getLanguage()]);
  const fmt = (value: number) => formatNumber(value, language);
  const stats: Stat[] = [
    {
      label: t("app.overview.certificates"),
      value: fmt(counts.certificates),
      note: t("app.overview.thisMonth", { count: fmt(counts.certificatesThisMonth) }),
      icon: FileBadge,
    },
    {
      label: t("app.overview.templates"),
      value: fmt(counts.readyTemplates),
      note: t("app.overview.templatesNote", { count: fmt(counts.templates) }),
      icon: LayoutTemplate,
    },
    {
      label: t("app.overview.recipients"),
      value: fmt(counts.recipients),
      note: t("app.overview.recipientsNote"),
      icon: Users,
    },
    {
      label: t("app.overview.team"),
      value: fmt(counts.team),
      note: t("app.overview.teamNote"),
      icon: UsersRound,
    },
  ];

  return (
    <dl className="grid grid-cols-2 overflow-hidden rounded-2xl border border-line bg-paper lg:grid-cols-4">
      {stats.map(({ label, value, note, icon: Icon }, index) => (
        <div
          key={label}
          className={cn(
            "relative flex min-w-0 flex-col justify-between px-3.5 py-3.5 sm:px-5 sm:py-4",
            index % 2 === 1 && "border-l border-line",
            index >= 2 && "border-t border-line lg:border-t-0",
            index === 2 && "lg:border-l",
          )}
        >
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="grid size-7 shrink-0 place-items-center rounded-lg bg-brand/10 text-brand-strong"
            >
              <Icon className="size-4" />
            </span>
            <dt className="text-sm font-medium text-ink-soft">{label}</dt>
          </div>
          <div className="mt-3">
            <dd className="text-[1.625rem] font-bold leading-none tabular-nums text-ink sm:text-[2rem]">
              {value}
            </dd>
            {note && <dd className="mt-2 text-xs text-ink-soft">{note}</dd>}
          </div>
        </div>
      ))}
    </dl>
  );
}
