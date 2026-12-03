import { getT } from "@/contexts/language/server";
import type { OverviewCounts } from "../service";

/** Four real numbers of the organization in one panel, separated by rules. */
export async function OverviewStats({ counts }: { counts: OverviewCounts }) {
  const t = await getT();
  const format = new Intl.NumberFormat("id-ID");
  const stats = [
    {
      label: t("app.overview.certificates"),
      value: format.format(counts.certificates),
      note: t("app.overview.thisMonth", { count: format.format(counts.certificatesThisMonth) }),
    },
    {
      label: t("app.overview.templates"),
      value: format.format(counts.readyTemplates),
      note: t("app.overview.templatesNote", { count: format.format(counts.templates) }),
    },
    { label: t("app.overview.recipients"), value: format.format(counts.recipients) },
    { label: t("app.overview.team"), value: format.format(counts.team) },
  ];

  return (
    <dl className="grid grid-cols-2 overflow-hidden rounded-2xl border border-line bg-paper lg:grid-cols-4">
      {stats.map((stat, index) => (
        <div
          key={stat.label}
          className={[
            "p-5 sm:p-6",
            index % 2 === 1 ? "border-l border-line" : "",
            index >= 2 ? "border-t border-line lg:border-t-0" : "",
            index === 2 ? "lg:border-l" : "",
          ].join(" ")}
        >
          <dt className="text-sm text-ink-soft">{stat.label}</dt>
          <dd className="mt-2 font-display text-3xl font-bold text-ink">{stat.value}</dd>
          {stat.note && <dd className="mt-1 text-xs text-ink-soft">{stat.note}</dd>}
        </div>
      ))}
    </dl>
  );
}
