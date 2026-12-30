import type { Route } from "next";
import Link from "next/link";
import { BarChart3 } from "lucide-react";
import { Panel } from "@/components/app/Panel";
import { orgHref } from "@/components/app/nav";
import { buttonStyles } from "@/components/site/button-styles";
import { getLanguage, getT } from "@/contexts/language/server";
import { formatNumber, localeForLanguage } from "@/lib/i18n/format";
import { cn } from "@/lib/utils";
import { barHeight, OVERVIEW_RANGES, type OverviewRange } from "../service";

interface IssuanceChartProps {
  slug: string;
  months: { month: Date; end?: Date; count: number }[];
  range?: OverviewRange;
  granularity?: "day" | "month";
}

function rangeHref(slug: string, range: OverviewRange): Route {
  const base = orgHref(slug);
  return (range === "6m" ? base : `${base}?range=${range}`) as Route;
}

/**
 * Certificates issued over the selected date range (default: last 6 months), with a compact
 * segmented range switcher right in the panel header.
 */
export async function IssuanceChart({
  slug,
  months,
  range = "6m",
  granularity = "month",
}: IssuanceChartProps) {
  const [t, language] = await Promise.all([getT(), getLanguage()]);
  const locale = localeForLanguage(language);
  const shortMonth = new Intl.DateTimeFormat(locale, { month: "short" });
  const longMonth = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" });
  const shortDay = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });
  const total = months.reduce((sum, { count }) => sum + count, 0);
  const max = Math.max(...months.map(({ count }) => count));
  const last = months.length - 1;

  const gridColsClass =
    months.length <= 3
      ? "grid-cols-3"
      : months.length > 6
        ? "grid-cols-6 sm:grid-cols-12"
        : "grid-cols-6";

  const rangeSwitcher = (
    <div
      role="group"
      aria-label={t("app.chart.rangeLabel")}
      className="inline-flex items-center rounded-lg border border-line bg-surface p-0.5 text-[0.6875rem]"
    >
      {OVERVIEW_RANGES.map((opt) => {
        const active = opt === range;
        return (
          <Link
            key={opt}
            href={rangeHref(slug, opt)}
            scroll={false}
            aria-current={active ? "page" : undefined}
            className={cn(
              "rounded-md px-2 py-1 font-medium whitespace-nowrap transition-all",
              active
                ? "bg-paper text-ink shadow-sm ring-1 ring-line/60"
                : "text-ink-soft hover:text-ink",
            )}
          >
            {t(`app.chart.range.${opt}`)}
          </Link>
        );
      })}
    </div>
  );

  return (
    <Panel
      id="issuance-title"
      title={t("app.chart.title")}
      description={t(`app.chart.lead.${range}`, { count: formatNumber(total, language) })}
      action={rangeSwitcher}
      className="h-full"
    >
      {total === 0 ? (
        <div className="flex h-full min-h-[12rem] flex-col items-center justify-center rounded-xl border border-dashed border-line px-6 py-8 text-center">
          <BarChart3 className="size-6 text-ink-soft" aria-hidden="true" />
          <p className="mt-3 max-w-[44ch] text-sm leading-relaxed text-ink-soft">
            {t("app.chart.empty")}
          </p>
          <Link
            href={orgHref(slug, "issuance/new")}
            className={buttonStyles({ variant: "secondary", size: "sm", className: "mt-5" })}
          >
            {t("app.action.issue")}
          </Link>
        </div>
      ) : (
        <>
          <div aria-hidden="true" className="relative">
            {/* Recessive guides at the top, middle and baseline. */}
            <div className="pointer-events-none absolute inset-x-0 top-6 flex h-40 flex-col justify-between">
              <span className="border-t border-dashed border-line" />
              <span className="border-t border-dashed border-line" />
              <span className="border-t border-line" />
            </div>
            <ol
              className={cn(
                "relative grid",
                gridColsClass,
                months.length > 6 ? "gap-1.5 sm:gap-2" : "gap-2 sm:gap-4",
              )}
            >
              {months.map(({ month, end, count }, index) => {
                const current = index === last;
                const height = barHeight(count, max);
                const axisLabel =
                  granularity === "day" ? shortDay.format(month) : shortMonth.format(month);
                const tooltipLabel =
                  granularity === "day" && end
                    ? `${shortDay.format(month)} – ${shortDay.format(new Date(end.getTime() - 1))}`
                    : longMonth.format(month);

                return (
                  <li key={month.toISOString()} className="group flex flex-col items-center">
                    <div className="flex h-[11.5rem] w-full flex-col justify-end pt-6">
                      <div
                        className="relative flex w-full justify-center"
                        style={{ height: `${height}%` }}
                      >
                        {current && count > 0 && (
                          <span className="absolute bottom-full mb-1.5 text-xs font-semibold tabular-nums text-ink">
                            {formatNumber(count, language)}
                          </span>
                        )}
                        <span
                          className={cn(
                            "pointer-events-none absolute bottom-full z-10 mb-2 hidden whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 text-xs font-medium text-paper opacity-0 shadow-[0_8px_20px_-8px_rgb(14_42_71/0.5)] transition-opacity duration-150 group-hover:opacity-100 sm:block",
                            index === 0 && "left-0",
                            index >= last - 1 && "right-0",
                            current && "!hidden",
                          )}
                        >
                          {tooltipLabel}:{" "}
                          {t("app.chart.tooltip", { count: formatNumber(count, language) })}
                        </span>
                        <span
                          className={cn(
                            "block h-full w-full max-w-11 rounded-t-[4px] transition-colors duration-150",
                            current ? "bg-brand" : "bg-brand/30 group-hover:bg-brand/55",
                          )}
                        />
                      </div>
                    </div>
                    <span
                      className={cn(
                        "mt-2.5 truncate text-[0.6875rem] capitalize sm:text-xs",
                        current ? "font-semibold text-ink" : "text-ink-soft",
                      )}
                    >
                      {axisLabel}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
          <table className="sr-only">
            <caption>{t("app.chart.caption")}</caption>
            <thead>
              <tr>
                <th scope="col">{t("app.chart.month")}</th>
                <th scope="col">{t("app.chart.count")}</th>
              </tr>
            </thead>
            <tbody>
              {months.map(({ month, count }) => (
                <tr key={month.toISOString()}>
                  <th scope="row">
                    {granularity === "day" ? shortDay.format(month) : longMonth.format(month)}
                  </th>
                  <td>{formatNumber(count, language)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </Panel>
  );
}
