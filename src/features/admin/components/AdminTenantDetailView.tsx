"use client";

import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Coins, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { formatCredits, formatSignedCredits, ledgerDirection } from "@/features/billing";
import { InvoiceDownloadButton } from "@/features/billing/components/InvoiceDownloadButton";
import { formatDateTime, formatMoney } from "@/lib/i18n/format";
import { cn } from "@/lib/utils";
import type { AdminTenantDetail } from "../types";
import { TenantFlagsDialog } from "./TenantFlagsDialog";
import { WalletAdjustDialog } from "./WalletAdjustDialog";

interface AdminTenantDetailViewProps {
  detail: AdminTenantDetail;
  timeZone: string;
  canAdjustWallet: boolean;
  canSuspend: boolean;
  canManageExempt: boolean;
  canViewRevenue: boolean;
}

/** Detail page view for `/admin/tenants/[id]`: wallet summary, top-up orders, and credit ledger. */
export function AdminTenantDetailView({
  detail,
  timeZone,
  canAdjustWallet,
  canSuspend,
  canManageExempt,
  canViewRevenue,
}: AdminTenantDetailViewProps) {
  const { t, language } = useLanguage();
  const router = useRouter();
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [flagsOpen, setFlagsOpen] = useState(false);
  const { tenant, orders, ledger } = detail;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Link
            href={"/admin/tenants" as Route}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-soft hover:text-ink"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            {t("admin.nav.tenants")}
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold text-ink">{tenant.name}</h1>
            <span className="rounded-md bg-surface px-2 py-0.5 font-mono text-xs text-ink-soft">
              {tenant.currency}
            </span>
            {tenant.isSuspended && (
              <span className="rounded-full bg-danger/10 px-2 py-0.5 text-xs font-semibold text-danger">
                {t("admin.tenants.suspended")}
              </span>
            )}
            {tenant.billingExempt && (
              <span className="rounded-full bg-brand/10 px-2 py-0.5 text-xs font-semibold text-brand-strong">
                {t("admin.tenants.billingExempt")}
              </span>
            )}
          </div>
          <p className="text-xs text-ink-soft">
            {tenant.ownerEmail ?? "–"} {tenant.billingEmail ? `· ${tenant.billingEmail}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canAdjustWallet && !tenant.billingExempt && (
            <button
              type="button"
              onClick={() => setAdjustOpen(true)}
              className={buttonStyles({ size: "sm", className: "h-8 gap-1.5" })}
            >
              <Coins className="size-3.5" aria-hidden="true" />
              {t("admin.tenants.adjustWalletTitle")}
            </button>
          )}
          {canSuspend && (
            <button
              type="button"
              onClick={() => setFlagsOpen(true)}
              className={buttonStyles({ variant: "secondary", size: "sm", className: "h-8 gap-1.5" })}
            >
              <ShieldAlert className="size-3.5" aria-hidden="true" />
              {t("admin.tenants.manageFlagsTitle")}
            </button>
          )}
        </div>
      </div>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-line bg-paper p-4">
          <p className="text-xs font-medium text-ink-soft">{t("admin.col.walletBalance")}</p>
          <p className="mt-1.5 text-xl font-bold tabular-nums text-ink">
            {tenant.billingExempt
              ? "∞"
              : formatCredits(tenant.balanceMinor, tenant.currency, language)}
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-paper p-4">
          <p className="text-xs font-medium text-ink-soft">{t("admin.kpi.paidOrders")}</p>
          <p className="mt-1.5 text-xl font-bold tabular-nums text-ink">{tenant.paidTopupCount}</p>
        </div>
        <div className="rounded-2xl border border-line bg-paper p-4">
          <p className="text-xs font-medium text-ink-soft">{t("admin.tenants.topupTotal")}</p>
          <p className="mt-1.5 text-xl font-bold tabular-nums text-ink">
            {formatMoney(tenant.paidTopupTotalMinor, tenant.currency, language)}
          </p>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-line bg-paper">
        <div className="border-b border-line px-4 py-3">
          <h2 className="text-sm font-semibold text-ink">{t("admin.overview.recentOrdersTitle")}</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-line bg-surface/60 font-semibold text-ink-soft">
                <th className="px-4 py-2">{t("admin.col.date")}</th>
                <th className="px-3 py-2">{t("admin.col.orderNo")}</th>
                <th className="px-3 py-2">{t("admin.col.provider")}</th>
                <th className="px-3 py-2">{t("admin.col.status")}</th>
                <th className="px-3 py-2 text-right">{t("admin.col.credits")}</th>
                <th className="px-4 py-2 text-right">{t("admin.col.grossTotal")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-ink-soft">
                    {t("admin.overview.noOrders")}
                  </td>
                </tr>
              ) : (
                orders.map((order) => (
                  <tr key={order.id} className="hover:bg-surface/40">
                    <td className="whitespace-nowrap px-4 py-2 text-ink-soft">
                      {formatDateTime(order.createdAt, { language, timeZone })}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 font-mono text-ink">
                      <span className="inline-flex items-center gap-2">
                        {order.orderNo}
                        {canViewRevenue && order.invoiceNo && (
                          <InvoiceDownloadButton invoiceNo={order.invoiceNo} />
                        )}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 capitalize text-ink-soft">
                      {order.provider}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 font-semibold">{order.status}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-verified">
                      +{formatCredits(order.creditAmountMinor, order.currency, language)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2 text-right font-semibold tabular-nums text-ink">
                      {formatMoney(order.totalMinor, order.currency, language)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-line bg-paper">
        <div className="border-b border-line px-4 py-3">
          <h2 className="text-sm font-semibold text-ink">{t("app.billing.ledgerTitle")}</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-line bg-surface/60 font-semibold text-ink-soft">
                <th className="px-4 py-2">{t("app.billing.col.date")}</th>
                <th className="px-3 py-2">{t("app.billing.col.type")}</th>
                <th className="px-3 py-2">{t("app.billing.col.detail")}</th>
                <th className="px-3 py-2 text-right">{t("app.billing.col.amount")}</th>
                <th className="px-4 py-2 text-right">{t("app.billing.col.balance")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {ledger.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-ink-soft">
                    {t("app.billing.ledgerEmptyTitle")}
                  </td>
                </tr>
              ) : (
                ledger.map((entry) => {
                  const dir = ledgerDirection(entry.entryType, entry.amountMinor);
                  const reason =
                    typeof entry.metadata.reason === "string"
                      ? entry.metadata.reason
                      : typeof entry.metadata.order_no === "string"
                        ? entry.metadata.order_no
                        : typeof entry.metadata.certificate_no === "string"
                          ? entry.metadata.certificate_no
                          : "–";
                  return (
                    <tr key={entry.id} className="hover:bg-surface/40">
                      <td className="whitespace-nowrap px-4 py-2 text-ink-soft">
                        {formatDateTime(entry.createdAt, { language, timeZone })}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 font-mono text-ink">
                        {entry.entryType}
                      </td>
                      <td className="max-w-xs truncate px-3 py-2 text-ink-soft">{reason}</td>
                      <td
                        className={cn(
                          "whitespace-nowrap px-3 py-2 text-right font-semibold tabular-nums",
                          dir === "credit" ? "text-verified" : "text-ink",
                        )}
                      >
                        {formatSignedCredits(entry.amountMinor, entry.currency, language)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2 text-right tabular-nums text-ink-soft">
                        {formatCredits(entry.balanceAfterMinor, entry.currency, language)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {adjustOpen && (
        <WalletAdjustDialog
          tenant={tenant}
          onClose={() => setAdjustOpen(false)}
          onSaved={() => router.refresh()}
        />
      )}
      {flagsOpen && (
        <TenantFlagsDialog
          tenant={tenant}
          canManageExempt={canManageExempt}
          onClose={() => setFlagsOpen(false)}
          onSaved={() => router.refresh()}
        />
      )}
    </div>
  );
}
