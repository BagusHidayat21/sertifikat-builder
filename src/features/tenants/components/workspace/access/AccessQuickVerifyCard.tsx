import { ArrowRight, Search } from "lucide-react";
import { buttonStyles } from "@/components/site/button-styles";
import type { getT } from "@/contexts/language/server";

type TranslateFn = Awaited<ReturnType<typeof getT>>;

interface AccessQuickVerifyCardProps {
  t: TranslateFn;
}

export function AccessQuickVerifyCard({ t }: AccessQuickVerifyCardProps) {
  return (
    <section className="rounded-2xl border border-line bg-paper p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand/10 text-brand-strong">
          <Search className="size-4" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-ink">{t("app.access.verifyTitle")}</h2>
          <p className="mt-0.5 text-sm text-ink-soft">{t("app.access.verifyLead")}</p>
        </div>
      </div>
      <form action="/search" method="GET" className="mt-4">
        <label htmlFor="dashboard-verify-q" className="sr-only">
          {t("app.access.verifyLabel")}
        </label>
        <div className="flex flex-col gap-2 rounded-xl border border-line bg-surface/60 p-1.5 transition-colors focus-within:border-brand focus-within:bg-paper focus-within:ring-4 focus-within:ring-brand/15 sm:flex-row sm:items-center sm:pl-3.5">
          <div className="flex min-w-0 flex-1 items-center gap-2.5 px-2 sm:px-0">
            <Search className="size-4 shrink-0 text-ink-soft" aria-hidden="true" />
            <input
              id="dashboard-verify-q"
              name="q"
              type="search"
              required
              autoComplete="off"
              spellCheck={false}
              placeholder={t("app.access.verifyPlaceholder")}
              className="h-9 min-w-0 flex-1 bg-transparent text-sm text-ink placeholder:text-ink-soft/80 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
            />
          </div>
          <button
            type="submit"
            className={buttonStyles({ size: "sm", className: "h-9 w-full shrink-0 sm:w-auto" })}
          >
            {t("app.access.verifySubmit")}
            <ArrowRight aria-hidden="true" />
          </button>
        </div>
      </form>
      <p className="mt-2 text-xs text-ink-soft">{t("app.access.verifyHint")}</p>
    </section>
  );
}
