"use client";

import type { Route } from "next";
import Link from "next/link";
import { Coins, ExternalLink, ShieldAlert } from "lucide-react";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { formatCredits } from "@/features/billing";
import { formatMoney, formatNumber } from "@/lib/i18n/format";
import { cn } from "@/lib/utils";
import type { AdminTenantRow } from "../types";

/** Aesthetic card grid for the admin tenant directory. */
export function TenantCardsGrid({
  tenants,
  canAdjustWallet,
  canSuspend,
  onAdjust,
  onFlag,
}: {
  tenants: AdminTenantRow[];
  canAdjustWallet: boolean;
  canSuspend: boolean;
  onAdjust: (tenant: AdminTenantRow) => void;
  onFlag: (tenant: AdminTenantRow) => void;
}) {
  const { t, language } = useLanguage();

  if (tenants.length === 0) {
    return (
      <div className="rounded-2xl border border-line bg-paper px-4 py-10 text-center text-sm text-ink-soft">
        {t("admin.tenants.empty")}
      </div>
    );
  }

  return (
    <ul className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
      {tenants.map((tenant) => (
        <li
          key={tenant.id}
          className="flex min-w-0 flex-col rounded-2xl border border-line bg-paper p-4 transition-all hover:border-ink/25 hover:shadow-[0_12px_32px_-20px_rgb(14_42_71/0.4)]"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <Link
                href={`/admin/tenants/${tenant.id}` as Route}
                className="block truncate text-sm font-semibold text-brand-strong hover:underline"
              >
                {tenant.name}
              </Link>
              <p className="truncate font-mono text-[0.6875rem] text-ink-soft">
                {tenant.slug ?? tenant.id.slice(0, 8)} · {tenant.currency}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap justify-end gap-1">
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[0.6875rem] font-semibold",
                  tenant.isSuspended
                    ? "bg-danger/10 text-danger"
                    : "bg-verified/10 text-verified",
                )}
              >
                {tenant.isSuspended ? t("admin.tenants.suspended") : t("admin.status.active")}
              </span>
              {tenant.billingExempt && (
                <span className="rounded-full bg-brand/10 px-2 py-0.5 text-[0.6875rem] font-semibold text-brand-strong">
                  Exempt
                </span>
              )}
            </div>
          </div>

          <p className="mt-2 truncate text-xs text-ink-soft">
            {tenant.ownerName ?? "–"}
            {tenant.ownerEmail && ` · ${tenant.ownerEmail}`}
          </p>

          <dl className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-surface/60 p-2.5 text-xs">
            <div className="min-w-0">
              <dt className="truncate text-[0.6875rem] text-ink-soft">
                {t("admin.col.walletBalance")}
              </dt>
              <dd className="truncate font-semibold tabular-nums text-ink">
                {tenant.billingExempt
                  ? "∞"
                  : formatCredits(tenant.balanceMinor, tenant.currency, language)}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="truncate text-[0.6875rem] text-ink-soft">
                {t("admin.kpi.certificates")}
              </dt>
              <dd className="truncate font-semibold tabular-nums text-ink">
                {formatNumber(tenant.certificateCount, language)}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="truncate text-[0.6875rem] text-ink-soft">
                {t("admin.tenants.topupTotal")}
              </dt>
              <dd className="truncate font-semibold tabular-nums text-ink">
                {formatMoney(tenant.paidTopupTotalMinor, tenant.currency, language)}
              </dd>
            </div>
          </dl>

          <div className="mt-3 flex flex-wrap items-center justify-end gap-1.5 border-t border-line/70 pt-3">
            {canAdjustWallet && !tenant.billingExempt && (
              <button
                type="button"
                onClick={() => onAdjust(tenant)}
                className={buttonStyles({
                  variant: "secondary",
                  size: "sm",
                  className: "h-7 gap-1 px-2 text-xs",
                })}
              >
                <Coins className="size-3" aria-hidden="true" />
                {t("admin.tenants.adjustBtn")}
              </button>
            )}
            {canSuspend && (
              <button
                type="button"
                onClick={() => onFlag(tenant)}
                className={buttonStyles({
                  variant: "secondary",
                  size: "sm",
                  className: "h-7 gap-1 px-2 text-xs",
                })}
              >
                <ShieldAlert className="size-3" aria-hidden="true" />
                {t("admin.tenants.flagsBtn")}
              </button>
            )}
            <Link
              href={`/admin/tenants/${tenant.id}` as Route}
              aria-label={t("admin.tenants.detailBtn")}
              className={buttonStyles({
                variant: "secondary",
                size: "sm",
                className: "h-7 px-2 text-xs",
              })}
            >
              <ExternalLink className="size-3" aria-hidden="true" />
            </Link>
          </div>
        </li>
      ))}
    </ul>
  );
}
