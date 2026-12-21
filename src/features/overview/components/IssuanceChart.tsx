import Link from "next/link";
import { BarChart3 } from "lucide-react";
import { Panel } from "@/components/app/Panel";
import { orgHref } from "@/components/app/nav";
import { buttonStyles } from "@/components/site/button-styles";
import { getLanguage, getT } from "@/contexts/language/server";
import { formatNumber, localeForLanguage } from "@/lib/i18n/format";
import { cn } from "@/lib/utils";
import { barHeight } from "../service";

interface IssuanceChartProps {
  slug: string;
  months: { month: Date; count: number }[];
}

/**
 * Certificates issued per month, one series in the brand blue: the current month is solid and
 * labelled, earlier months are lighter. Hovering a month shows its number. The bars are hidden
 * from screen readers, which get the same numbers as a table.
 */
export async function IssuanceChart({ slug, months }: IssuanceChartProps) {
  const [t, language] = await Promise.all([getT(), getLanguage()]);
  const locale = localeForLanguage(language);
  const short = new Intl.DateTimeFormat(locale, { month: "short" });
  const long = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" });
  const total = months.reduce((sum, { count }) => sum + count, 0);
  const max = Math.max(...months.map(({ count }) => count));
  const last = months.length - 1;

  return (
    <Panel
      id="issuance-title"
      title={t("app.chart.title")}
      description={t("app.chart.lead", { count: formatNumber(total, language) })}
    >
      {total === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed border-line px-6 py-8 text-center">
          <BarChart3 className="size-6 text-ink-soft" aria-hidden="true" />
          <p className="mt-3 max-w-[44ch] text-sm leading-relaxed text-ink-soft">
            {t("app.chart.empty")}
          </p>
          <Link
            href={orgHref(slug, "penerbitan/baru")}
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
            <ol className="relative grid grid-cols-6 gap-2 sm:gap-4">
              {months.map(({ month, count }, index) => {
                const current = index === last;
                const height = barHeight(count, max);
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
                          {long.format(month)}:{" "}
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
                        "mt-2.5 text-xs capitalize",
                        current ? "font-semibold text-ink" : "text-ink-soft",
                      )}
                    >
                      {short.format(month)}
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
                  <th scope="row">{long.format(month)}</th>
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
