import type { Route } from "next";
import Link from "next/link";
import { ReceiptText } from "lucide-react";
import { EmptyState } from "@/components/app/EmptyState";
import { Pagination } from "@/components/app/Pagination";
import { orgHref } from "@/components/app/nav";
import { getLanguage, getT } from "@/contexts/language/server";
import { formatDateTime, formatMoney } from "@/lib/i18n/format";
import { getUserTimeZone } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";
import { formatSignedMinor, ledgerDirection } from "../pricing";
import { LEDGER_PAGE_SIZE } from "../server";
import type { CreditLedgerEntry } from "../types";

interface LedgerTableProps {
  slug: string;
  entries: CreditLedgerEntry[];
  total: number;
  page: number;
  activeType: string;
}

const FILTER_TYPES = [
  "all",
  "welcome_bonus",
  "topup",
  "issue_debit",
  "refund",
  "manual_adjustment",
] as const;

function entryDescription(entry: CreditLedgerEntry): string | null {
  const certNo =
    typeof entry.metadata.certificate_no === "string" ? entry.metadata.certificate_no : null;
  const recipient =
    typeof entry.metadata.recipient_name === "string" ? entry.metadata.recipient_name : null;
  const reason = typeof entry.metadata.reason === "string" ? entry.metadata.reason : null;
  if (certNo && recipient) return `${certNo} · ${recipient}`;
  if (certNo) return certNo;
  if (reason) return reason;
  return null;
}

/** Immutable credit/debit ledger table for `/org/[org]/billing`. */
export async function LedgerTable({ slug, entries, total, page, activeType }: LedgerTableProps) {
  const [t, language, timeZone] = await Promise.all([getT(), getLanguage(), getUserTimeZone()]);
  const basePath = orgHref(slug, "billing");

  function filterHref(type: string): Route {
    const params = new URLSearchParams();
    if (type !== "all") params.set("type", type);
    const qs = params.toString();
    return (qs ? `${basePath}?${qs}` : basePath) as Route;
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-paper">
      <div className="flex flex-col gap-3 border-b border-line px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div>
          <h2 className="text-base font-semibold text-ink">{t("app.billing.ledgerTitle")}</h2>
          <p className="mt-0.5 text-xs text-ink-soft">{t("app.billing.ledgerLead")}</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {FILTER_TYPES.map((type) => {
            const active = activeType === type;
            return (
              <Link
                key={type}
                href={filterHref(type)}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                  active
                    ? "border-brand bg-brand/10 text-brand-strong"
                    : "border-line bg-paper text-ink-soft hover:border-ink/30 hover:text-ink",
                )}
              >
                {t(`app.billing.filter.${type}`)}
              </Link>
            );
          })}
        </div>
      </div>

      {entries.length === 0 ? (
        <EmptyState
          icon={ReceiptText}
          title={t("app.billing.ledgerEmptyTitle")}
          body={t("app.billing.ledgerEmptyBody")}
        />
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-surface/60 text-xs font-semibold text-ink-soft">
                  <th className="px-4 py-2.5 sm:px-5">{t("app.billing.col.date")}</th>
                  <th className="px-4 py-2.5">{t("app.billing.col.type")}</th>
                  <th className="px-4 py-2.5">{t("app.billing.col.detail")}</th>
                  <th className="px-4 py-2.5 text-right">{t("app.billing.col.amount")}</th>
                  <th className="px-4 py-2.5 text-right sm:px-5">{t("app.billing.col.balance")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {entries.map((entry) => {
                  const dir = ledgerDirection(entry.entryType, entry.amountMinor);
                  const detail = entryDescription(entry);
                  const exempt = entry.metadata.billing_exempt === true;
                  return (
                    <tr key={entry.id} className="hover:bg-surface/40">
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-ink-soft sm:px-5">
                        {formatDateTime(entry.createdAt, { language, timeZone })}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={cn(
                            "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold",
                            dir === "credit"
                              ? "bg-verified/10 text-verified"
                              : dir === "zero"
                                ? "bg-surface text-ink-soft"
                                : "bg-brand/10 text-brand-strong",
                          )}
                        >
                          {t(`app.billing.entry.${entry.entryType}`)}
                        </span>
                      </td>
                      <td
                        className="max-w-[18rem] truncate px-4 py-3 text-xs text-ink"
                        title={detail ?? undefined}
                      >
                        {detail ?? "–"}
                        {exempt && (
                          <span className="ml-1.5 rounded bg-verified/10 px-1.5 py-0.5 text-[0.6875rem] font-medium text-verified">
                            {t("app.billing.exemptTag")}
                          </span>
                        )}
                      </td>
                      <td
                        className={cn(
                          "whitespace-nowrap px-4 py-3 text-right text-xs font-semibold tabular-nums",
                          dir === "credit"
                            ? "text-verified"
                            : dir === "debit"
                              ? "text-ink"
                              : "text-ink-soft",
                        )}
                      >
                        {formatSignedMinor(entry.amountMinor, entry.currency, language)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right text-xs tabular-nums text-ink-soft sm:px-5">
                        {formatMoney(entry.balanceAfterMinor, entry.currency, language)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <Pagination
            path={basePath}
            page={page}
            total={total}
            pageSize={LEDGER_PAGE_SIZE}
            params={activeType !== "all" ? { type: activeType } : undefined}
          />
        </>
      )}
    </section>
  );
}
