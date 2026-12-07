import type { LucideIcon } from "lucide-react";
import { FileBadge, LayoutTemplate, Users, UsersRound } from "lucide-react";
import { getT } from "@/contexts/language/server";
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
  const t = await getT();
  const format = new Intl.NumberFormat("id-ID");
  const stats: Stat[] = [
    {
      label: t("app.overview.certificates"),
      value: format.format(counts.certificates),
      note: t("app.overview.thisMonth", { count: format.format(counts.certificatesThisMonth) }),
      icon: FileBadge,
    },
    {
      label: t("app.overview.templates"),
      value: format.format(counts.readyTemplates),
      note: t("app.overview.templatesNote", { count: format.format(counts.templates) }),
      icon: LayoutTemplate,
    },
    {
      label: t("app.overview.recipients"),
      value: format.format(counts.recipients),
      note: t("app.overview.recipientsNote"),
      icon: Users,
    },
    {
      label: t("app.overview.team"),
      value: format.format(counts.team),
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
            "relative flex min-w-0 flex-col px-3.5 py-3.5 sm:px-5 sm:py-4",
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
          <dd className="mt-3 text-[1.625rem] font-bold leading-none tabular-nums text-ink sm:text-[2rem]">
            {value}
          </dd>
          {note && <dd className="mt-2 text-xs text-ink-soft">{note}</dd>}
        </div>
      ))}
    </dl>
  );
}
