import type { Route } from "next";
import Link from "next/link";
import { ReceiptText } from "lucide-react";
import { EmptyState } from "@/components/app/EmptyState";
import { Pagination } from "@/components/app/Pagination";
import { orgHref } from "@/components/app/nav";
import { getLanguage, getT } from "@/contexts/language/server";
import { formatDateTime } from "@/lib/i18n/format";
import { getUserTimeZone } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";
import { formatCredits, formatSignedCredits, ledgerDirection } from "../pricing";
import { LEDGER_PAGE_SIZE } from "../server";
import type { CreditLedgerEntry } from "../types";
import { InvoiceDownloadButton } from "./InvoiceDownloadButton";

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

function formatProviderLabel(raw: unknown): string | null {
  if (raw === "midtrans") return "Midtrans";
  if (raw === "paypal") return "PayPal";
  if (raw === "manual_transfer") return "Transfer";
  return typeof raw === "string" && raw.trim() ? raw : null;
}

function entryDescription(entry: CreditLedgerEntry): string | null {
  const certNo =
    typeof entry.metadata.certificate_no === "string" ? entry.metadata.certificate_no : null;
  const recipient =
    typeof entry.metadata.recipient_name === "string" ? entry.metadata.recipient_name : null;
  const orderNo = typeof entry.metadata.order_no === "string" ? entry.metadata.order_no : null;
  const provider = formatProviderLabel(entry.metadata.provider);
  const reason = typeof entry.metadata.reason === "string" ? entry.metadata.reason : null;
  if (certNo && recipient) return `${certNo} · ${recipient}`;
  if (certNo) return certNo;
  if (orderNo && provider) return `${orderNo} · ${provider}`;
  if (orderNo) return orderNo;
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
      <div className="flex flex-col gap-2.5 border-b border-line px-3.5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-5 sm:py-4">
        <div>
          <h2 className="text-base font-semibold text-ink">{t("app.billing.ledgerTitle")}</h2>
          <p className="mt-0.5 text-xs text-ink-soft">{t("app.billing.ledgerLead")}</p>
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
          {FILTER_TYPES.map((type) => {
            const active = activeType === type;
            return (
              <Link
                key={type}
                href={filterHref(type)}
                className={cn(
                  "shrink-0 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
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
          {/* Mobile compact list (no horizontal scroll) */}
          <ul className="divide-y divide-line sm:hidden">
            {entries.map((entry) => {
              const dir = ledgerDirection(entry.entryType, entry.amountMinor);
              const detail = entryDescription(entry);
              const exempt = entry.metadata.billing_exempt === true;
              const invoiceNo =
                entry.entryType === "topup" && typeof entry.metadata.order_no === "string"
                  ? `INV-${entry.metadata.order_no}`
                  : null;
              return (
                <li key={entry.id} className="space-y-1 px-3.5 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span
                        className={cn(
                          "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold",
                          dir === "credit"
                            ? "bg-verified/10 text-verified"
                            : dir === "zero"
                              ? "bg-surface text-ink-soft"
                              : "bg-brand/10 text-brand-strong",
                        )}
                      >
                        {t(`app.billing.entry.${entry.entryType}`)}
                      </span>
                      {invoiceNo && <InvoiceDownloadButton invoiceNo={invoiceNo} />}
                    </span>
                    <span
                      className={cn(
                        "text-xs font-semibold tabular-nums",
                        dir === "credit"
                          ? "text-verified"
                          : dir === "debit"
                            ? "text-ink"
                            : "text-ink-soft",
                      )}
                    >
                      {formatSignedCredits(entry.amountMinor, entry.currency, language)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs text-ink-soft">
                    <span className="truncate">
                      {formatDateTime(entry.createdAt, { language, timeZone })}
                      {detail ? ` · ${detail}` : ""}
                      {exempt ? ` · ${t("app.billing.exemptTag")}` : ""}
                    </span>
                    <span className="shrink-0 tabular-nums">
                      {formatCredits(entry.balanceAfterMinor, entry.currency, language)}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Desktop/tablet 5-column table */}
          <div className="hidden overflow-x-auto sm:block">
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
                  const invoiceNo =
                    entry.entryType === "topup" && typeof entry.metadata.order_no === "string"
                      ? `INV-${entry.metadata.order_no}`
                      : null;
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
                        <span className="inline-flex items-center gap-2">
                          <span className="truncate">{detail ?? "–"}</span>
                          {invoiceNo && <InvoiceDownloadButton invoiceNo={invoiceNo} />}
                        </span>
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
                        {formatSignedCredits(entry.amountMinor, entry.currency, language)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right text-xs tabular-nums text-ink-soft sm:px-5">
                        {formatCredits(entry.balanceAfterMinor, entry.currency, language)}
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
