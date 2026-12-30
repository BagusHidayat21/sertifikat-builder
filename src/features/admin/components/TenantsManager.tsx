"use client";

import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Coins, ExternalLink, Search, ShieldAlert, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useViewMode, ViewModeToggle } from "@/components/app/ViewModeToggle";
import { buttonStyles } from "@/components/site/button-styles";
import { inputStyles } from "@/components/site/Field";
import { useLanguage } from "@/contexts/language";
import { CURRENCY_OPTIONS, formatCredits } from "@/features/billing";
import { SEARCH_DEBOUNCE_MS } from "@/hooks/useDebounce";
import { formatMoney, formatNumber } from "@/lib/i18n/format";
import { cn } from "@/lib/utils";
import type { AdminTenantRow } from "../types";
import { TenantCardsGrid } from "./TenantCardsGrid";
import { TenantFlagsDialog } from "./TenantFlagsDialog";
import { WalletAdjustDialog } from "./WalletAdjustDialog";

interface TenantsManagerProps {
  tenants: AdminTenantRow[];
  initialQuery: string;
  initialCurrency: string;
  initialStatus: string;
  canAdjustWallet: boolean;
  canSuspend: boolean;
  canManageExempt: boolean;
}

/** Searchable, filterable tenant directory with wallet adjustment and status controls. */
export function TenantsManager({
  tenants,
  initialQuery,
  initialCurrency,
  initialStatus,
  canAdjustWallet,
  canSuspend,
  canManageExempt,
}: TenantsManagerProps) {
  const { t, language } = useLanguage();
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [q, setQ] = useState(initialQuery);
  const [currency, setCurrency] = useState(initialCurrency);
  const [status, setStatus] = useState(initialStatus);
  const [adjusting, setAdjusting] = useState<AdminTenantRow | null>(null);
  const [flagging, setFlagging] = useState<AdminTenantRow | null>(null);
  const [viewMode, setViewMode] = useViewMode("admin-tenants", "list");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isComposingRef = useRef(false);

  const cancelPending = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => cancelPending, [cancelPending]);

  const applyFilters = useCallback(
    (nextQ: string, nextCur: string, nextStatus: string) => {
      const params = new URLSearchParams();
      if (nextQ.trim()) params.set("q", nextQ.trim());
      if (nextCur !== "all") params.set("currency", nextCur);
      if (nextStatus !== "all") params.set("status", nextStatus);
      const qs = params.toString();
      const currentQs = new URLSearchParams(window.location.search).toString();
      if (qs === currentQs) return;
      const href = (qs ? `/admin/tenants?${qs}` : "/admin/tenants") as Route;
      startTransition(() => {
        router.replace(href, { scroll: false });
      });
    },
    [router, startTransition],
  );

  const scheduleFilters = useCallback(
    (nextQ: string, nextCur: string, nextStatus: string) => {
      cancelPending();
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        applyFilters(nextQ, nextCur, nextStatus);
      }, SEARCH_DEBOUNCE_MS);
    },
    [applyFilters, cancelPending],
  );

  function handleSearchSubmit(event: React.FormEvent) {
    event.preventDefault();
    cancelPending();
    applyFilters(q, currency, status);
  }

  return (
    <div className="space-y-3">
      <form
        onSubmit={handleSearchSubmit}
        className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-paper p-3"
      >
        <div className="relative min-w-[14rem] flex-1">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-soft"
            aria-hidden="true"
          />
          <input
            type="search"
            enterKeyHint="search"
            value={q}
            onChange={(e) => {
              const next = e.target.value;
              setQ(next);
              cancelPending();
              if (!isComposingRef.current) {
                scheduleFilters(next, currency, status);
              }
            }}
            onCompositionStart={() => {
              isComposingRef.current = true;
              cancelPending();
            }}
            onCompositionEnd={(e) => {
              isComposingRef.current = false;
              scheduleFilters(e.currentTarget.value, currency, status);
            }}
            placeholder={t("admin.tenants.searchPlaceholder")}
            className={cn(
              inputStyles,
              "h-8 w-full pl-8 pr-7 text-xs [&::-webkit-search-cancel-button]:hidden",
            )}
          />
          {q && (
            <button
              type="button"
              onClick={() => {
                cancelPending();
                setQ("");
                applyFilters("", currency, status);
              }}
              aria-label={t("app.list.clearSearch")}
              className="absolute right-1.5 top-1/2 grid size-5 -translate-y-1/2 place-items-center rounded text-ink-soft hover:bg-surface hover:text-ink"
            >
              <X className="size-3" aria-hidden="true" />
            </button>
          )}
        </div>
        <select
          value={currency}
          onChange={(e) => {
            cancelPending();
            setCurrency(e.target.value);
            applyFilters(q, e.target.value, status);
          }}
          aria-label={t("admin.col.currency")}
          className={cn(inputStyles, "h-8 w-28 text-xs")}
        >
          <option value="all">{t("admin.filter.allCurrencies")}</option>
          {CURRENCY_OPTIONS.map((c) => (
            <option key={c.code} value={c.code}>
              {c.code}
            </option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => {
            cancelPending();
            setStatus(e.target.value);
            applyFilters(q, currency, e.target.value);
          }}
          aria-label={t("admin.col.status")}
          className={cn(inputStyles, "h-8 w-36 text-xs")}
        >
          <option value="all">{t("admin.filter.allStatuses")}</option>
          <option value="active">{t("admin.status.active")}</option>
          <option value="suspended">{t("admin.tenants.suspended")}</option>
          <option value="exempt">{t("admin.tenants.billingExempt")}</option>
        </select>
        <ViewModeToggle mode={viewMode} onChange={setViewMode} className="ml-auto" />
      </form>

      {viewMode === "card" ? (
        <TenantCardsGrid
          tenants={tenants}
          canAdjustWallet={canAdjustWallet}
          canSuspend={canSuspend}
          onAdjust={setAdjusting}
          onFlag={setFlagging}
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-line bg-paper">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-line bg-surface/70 text-[0.6875rem] font-semibold uppercase tracking-wide text-ink-soft">
                <th className="px-4 py-2.5">{t("admin.col.tenant")}</th>
                <th className="px-3 py-2.5">{t("admin.tenants.owner")}</th>
                <th className="px-3 py-2.5">{t("admin.col.status")}</th>
                <th className="px-3 py-2.5 text-right">{t("admin.col.walletBalance")}</th>
                <th className="px-3 py-2.5 text-right">{t("admin.kpi.certificates")}</th>
                <th className="px-3 py-2.5 text-right">{t("admin.tenants.topupTotal")}</th>
                <th className="px-4 py-2.5 text-right">{t("admin.col.actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {tenants.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-ink-soft">
                    {t("admin.tenants.empty")}
                  </td>
                </tr>
              ) : (
                tenants.map((tenant) => (
                  <tr key={tenant.id} className="hover:bg-surface/40">
                    <td className="px-4 py-2.5">
                      <Link
                        href={`/admin/tenants/${tenant.id}` as Route}
                        className="font-semibold text-brand-strong hover:underline"
                      >
                        {tenant.name}
                      </Link>
                      <p className="font-mono text-[0.6875rem] text-ink-soft">
                        {tenant.slug ?? tenant.id.slice(0, 8)} · {tenant.currency}
                      </p>
                    </td>
                    <td className="px-3 py-2.5 text-ink-soft">
                      <p className="truncate text-ink">{tenant.ownerName ?? "–"}</p>
                      <p className="truncate text-[0.6875rem]">{tenant.ownerEmail ?? "–"}</p>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <div className="flex flex-wrap gap-1">
                        <span
                          className={cn(
                            "inline-flex rounded-full px-2 py-0.5 text-[0.6875rem] font-semibold",
                            tenant.isSuspended
                              ? "bg-danger/10 text-danger"
                              : "bg-verified/10 text-verified",
                          )}
                        >
                          {tenant.isSuspended
                            ? t("admin.tenants.suspended")
                            : t("admin.status.active")}
                        </span>
                        {tenant.billingExempt && (
                          <span className="inline-flex rounded-full bg-brand/10 px-2 py-0.5 text-[0.6875rem] font-semibold text-brand-strong">
                            Exempt
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold tabular-nums text-ink">
                      {tenant.billingExempt
                        ? "∞"
                        : formatCredits(tenant.balanceMinor, tenant.currency, language)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums text-ink-soft">
                      {formatNumber(tenant.certificateCount, language)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums text-ink">
                      {formatMoney(tenant.paidTopupTotalMinor, tenant.currency, language)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {canAdjustWallet && !tenant.billingExempt && (
                          <button
                            type="button"
                            onClick={() => setAdjusting(tenant)}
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
                            onClick={() => setFlagging(tenant)}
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
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        </div>
      )}

      {adjusting && (
        <WalletAdjustDialog
          key={adjusting.id}
          tenant={adjusting}
          onClose={() => setAdjusting(null)}
          onSaved={() => router.refresh()}
        />
      )}

      {flagging && (
        <TenantFlagsDialog
          key={flagging.id}
          tenant={flagging}
          canManageExempt={canManageExempt}
          onClose={() => setFlagging(null)}
          onSaved={() => router.refresh()}
        />
      )}
    </div>
  );
}
