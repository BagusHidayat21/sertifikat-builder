import type { Route } from "next";
import Link from "next/link";
import { Award, Building2, Coins, ReceiptText, ShieldAlert } from "lucide-react";
import { AppPageHeader } from "@/components/app/AppPageHeader";
import { Panel, panelLinkClass } from "@/components/app/Panel";
import { getLanguage, getT } from "@/contexts/language/server";
import { formatCredits } from "@/features/billing";
import { InvoiceDownloadButton } from "@/features/billing/components/InvoiceDownloadButton";
import { formatDateTime, formatMoney, formatNumber } from "@/lib/i18n/format";
import { getUserTimeZone } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";
import type { AdminPlatformOverview, AdminTopupOrderRow } from "../types";

interface AdminOverviewViewProps {
  overview: AdminPlatformOverview;
  recentOrders: AdminTopupOrderRow[];
  canViewRevenue: boolean;
}

/** `/admin`: platform-wide tenant, certificate, revenue, credit consumption, and recent order metrics. */
export async function AdminOverviewView({
  overview,
  recentOrders,
  canViewRevenue,
}: AdminOverviewViewProps) {
  const [t, language, timeZone] = await Promise.all([getT(), getLanguage(), getUserTimeZone()]);

  return (
    <div className="space-y-4">
      <AppPageHeader title={t("admin.overview.title")} description={t("admin.overview.lead")} />

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-line bg-paper p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-ink-soft">{t("admin.kpi.tenants")}</span>
            <Building2 className="size-4 text-brand-strong" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-ink">
            {formatNumber(overview.tenants.total, language)}
          </p>
          <p className="mt-1 text-xs text-ink-soft">
            {t("admin.kpi.tenantsHint", {
              active: overview.tenants.active,
              suspended: overview.tenants.suspended,
              exempt: overview.tenants.billingExempt,
            })}
          </p>
        </div>

        <div className="rounded-2xl border border-line bg-paper p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-ink-soft">{t("admin.kpi.certificates")}</span>
            <Award className="size-4 text-brand-strong" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-ink">
            {formatNumber(overview.certificates.total, language)}
          </p>
          <p className="mt-1 text-xs text-ink-soft">
            {t("admin.kpi.certificatesHint", {
              last30d: formatNumber(overview.certificates.issued30d, language),
            })}
          </p>
        </div>

        <div className="rounded-2xl border border-line bg-paper p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-ink-soft">{t("admin.kpi.retentionWatch")}</span>
            <ShieldAlert className="size-4 text-brand-strong" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-ink">
            {formatNumber(
              overview.certificates.expiringSoon + overview.certificates.gracePeriod,
              language,
            )}
          </p>
          <p className="mt-1 text-xs text-ink-soft">
            {t("admin.kpi.retentionHint", {
              expiring: overview.certificates.expiringSoon,
              grace: overview.certificates.gracePeriod,
            })}
          </p>
        </div>

        <div className="rounded-2xl border border-line bg-paper p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-ink-soft">{t("admin.kpi.paidOrders")}</span>
            <Coins className="size-4 text-verified" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-ink">
            {formatNumber(
              overview.revenueByCurrency.reduce((acc, r) => acc + r.paidOrders, 0),
              language,
            )}
          </p>
          <p className="mt-1 text-xs text-ink-soft">
            {t("admin.kpi.currenciesCount", { count: overview.revenueByCurrency.length })}
          </p>
        </div>
      </section>

      {canViewRevenue && (
        <div className="grid gap-4 xl:grid-cols-2">
          <Panel
            id="admin-revenue-panel"
            title={t("admin.overview.revenueTitle")}
            description={t("admin.overview.revenueLead")}
            flush
          >
            {overview.revenueByCurrency.length === 0 ? (
              <p className="px-4 py-6 text-sm text-ink-soft">{t("admin.overview.noRevenue")}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-y border-line bg-surface/60 font-semibold text-ink-soft">
                      <th className="px-4 py-2">{t("admin.col.currency")}</th>
                      <th className="px-3 py-2 text-right">{t("admin.col.orders")}</th>
                      <th className="px-3 py-2 text-right">{t("admin.col.subtotal")}</th>
                      <th className="px-3 py-2 text-right">{t("admin.col.tax")}</th>
                      <th className="px-3 py-2 text-right">{t("admin.col.grossTotal")}</th>
                      <th className="px-4 py-2 text-right">{t("admin.col.last30d")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {overview.revenueByCurrency.map((row) => (
                      <tr key={row.currency} className="hover:bg-surface/40">
                        <td className="px-4 py-2.5 font-mono font-semibold text-ink">
                          {row.currency}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-ink-soft">
                          {formatNumber(row.paidOrders, language)}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-ink">
                          {formatMoney(row.subtotalMinor, row.currency, language)}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-ink-soft">
                          {formatMoney(row.taxMinor, row.currency, language)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-ink">
                          {formatMoney(row.totalMinor, row.currency, language)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-medium tabular-nums text-verified">
                          {formatMoney(row.paid30dTotalMinor, row.currency, language)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>

          <Panel
            id="admin-credits-panel"
            title={t("admin.overview.creditsTitle")}
            description={t("admin.overview.creditsLead")}
            flush
          >
            {overview.creditsByCurrency.length === 0 ? (
              <p className="px-4 py-6 text-sm text-ink-soft">{t("admin.overview.noCredits")}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-y border-line bg-surface/60 font-semibold text-ink-soft">
                      <th className="px-4 py-2">{t("admin.col.currency")}</th>
                      <th className="px-3 py-2 text-right">{t("admin.col.walletBalance")}</th>
                      <th className="px-3 py-2 text-right">{t("admin.col.topupCredits")}</th>
                      <th className="px-3 py-2 text-right">{t("admin.col.welcomeCredits")}</th>
                      <th className="px-4 py-2 text-right">{t("admin.col.consumedCredits")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {overview.creditsByCurrency.map((row) => (
                      <tr key={row.currency} className="hover:bg-surface/40">
                        <td className="px-4 py-2.5 font-mono font-semibold text-ink">
                          {row.currency}
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-ink">
                          {formatCredits(row.totalBalanceMinor, row.currency, language)}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-verified">
                          {formatCredits(row.topupMinor, row.currency, language)}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-ink-soft">
                          {formatCredits(row.welcomeBonusMinor, row.currency, language)}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-brand-strong">
                          {formatCredits(
                            row.issuedDebitMinor + row.renewalDebitMinor,
                            row.currency,
                            language,
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </div>
      )}

      <Panel
        id="admin-recent-orders"
        title={t("admin.overview.recentOrdersTitle")}
        description={t("admin.overview.recentOrdersLead")}
        action={
          <Link href={"/admin/tenants" as Route} className={panelLinkClass}>
            {t("admin.nav.tenants")}
          </Link>
        }
        flush
      >
        {recentOrders.length === 0 ? (
          <div className="flex items-center gap-2 px-4 py-6 text-sm text-ink-soft">
            <ReceiptText className="size-4" aria-hidden="true" />
            {t("admin.overview.noOrders")}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-y border-line bg-surface/60 font-semibold text-ink-soft">
                  <th className="px-4 py-2">{t("admin.col.date")}</th>
                  <th className="px-3 py-2">{t("admin.col.orderNo")}</th>
                  <th className="px-3 py-2">{t("admin.col.tenant")}</th>
                  <th className="px-3 py-2">{t("admin.col.provider")}</th>
                  <th className="px-3 py-2">{t("admin.col.status")}</th>
                  <th className="px-3 py-2 text-right">{t("admin.col.credits")}</th>
                  <th className="px-4 py-2 text-right">{t("admin.col.grossTotal")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {recentOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-surface/40">
                    <td className="whitespace-nowrap px-4 py-2.5 text-ink-soft">
                      {formatDateTime(order.createdAt, { language, timeZone })}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 font-mono text-ink">
                      <span className="inline-flex items-center gap-2">
                        {order.orderNo}
                        {canViewRevenue && order.invoiceNo && (
                          <InvoiceDownloadButton invoiceNo={order.invoiceNo} />
                        )}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <Link
                        href={`/admin/tenants/${order.tenantId}` as Route}
                        className="font-medium text-brand-strong hover:underline"
                      >
                        {order.tenantName}
                      </Link>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 capitalize text-ink-soft">
                      {order.provider}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <span
                        className={cn(
                          "inline-flex rounded-full px-2 py-0.5 text-[0.6875rem] font-semibold",
                          order.status === "paid"
                            ? "bg-verified/10 text-verified"
                            : order.status === "pending"
                              ? "bg-brand/10 text-brand-strong"
                              : "bg-danger/10 text-danger",
                        )}
                      >
                        {order.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-medium tabular-nums text-verified">
                      +{formatCredits(order.creditAmountMinor, order.currency, language)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right font-semibold tabular-nums text-ink">
                      {formatMoney(order.totalMinor, order.currency, language)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
