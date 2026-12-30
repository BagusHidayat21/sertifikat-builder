"use client";

import { ArrowDown, ArrowUp, Pencil, Power } from "lucide-react";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { formatCredits, type TopupPackage } from "@/features/billing";
import { formatDateTime, formatMoney } from "@/lib/i18n/format";
import { cn } from "@/lib/utils";
import type { AdminPromoCode } from "../types";

export function TopupPackageCardsGrid({
  packages,
  busyId,
  onMove,
  onEdit,
  onToggle,
}: {
  packages: TopupPackage[];
  busyId: string | null;
  onMove: (index: number, delta: -1 | 1) => void;
  onEdit: (pkg: TopupPackage) => void;
  onToggle: (pkg: TopupPackage) => void;
}) {
  const { t, language } = useLanguage();

  if (packages.length === 0) {
    return (
      <div className="rounded-2xl border border-line bg-paper px-4 py-10 text-center text-sm text-ink-soft">
        {t("admin.packages.empty")}
      </div>
    );
  }

  return (
    <ul className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
      {packages.map((pkg, idx) => (
        <li
          key={pkg.id}
          className="flex min-w-0 flex-col rounded-2xl border border-line bg-paper p-4 transition-all hover:border-ink/25 hover:shadow-[0_12px_32px_-20px_rgb(14_42_71/0.4)]"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="truncate text-sm font-semibold text-ink">{pkg.name}</span>
                {pkg.isFeatured && (
                  <span className="rounded bg-brand/10 px-1.5 py-0.5 text-[0.625rem] font-semibold text-brand-strong">
                    {t("app.billing.packageFeatured")}
                  </span>
                )}
              </div>
              {pkg.description && (
                <p className="mt-0.5 line-clamp-2 text-xs text-ink-soft">{pkg.description}</p>
              )}
            </div>
            <span
              className={cn(
                "shrink-0 rounded-full px-2 py-0.5 text-[0.6875rem] font-semibold",
                pkg.isActive ? "bg-verified/10 text-verified" : "bg-surface text-ink-soft",
              )}
            >
              {pkg.isActive ? t("admin.status.active") : t("admin.status.inactive")}
            </span>
          </div>

          <p className="mt-3 text-xl font-bold tabular-nums text-ink">
            {formatMoney(pkg.priceMinor, pkg.currency, language)}
          </p>
          <p className="mt-0.5 text-xs tabular-nums text-ink-soft">
            {formatCredits(pkg.creditAmountMinor, pkg.currency, language)}
            {pkg.bonusCreditMinor > 0 && (
              <span className="ml-1.5 font-semibold text-verified">
                +{formatCredits(pkg.bonusCreditMinor, pkg.currency, language)}
              </span>
            )}
          </p>

          <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line/70 pt-3">
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                disabled={idx === 0 || busyId !== null}
                onClick={() => onMove(idx, -1)}
                aria-label={t("admin.packages.moveUp")}
                className="grid size-7 place-items-center rounded border border-line bg-paper text-ink-soft hover:text-ink disabled:opacity-40"
              >
                <ArrowUp className="size-3" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={idx === packages.length - 1 || busyId !== null}
                onClick={() => onMove(idx, 1)}
                aria-label={t("admin.packages.moveDown")}
                className="grid size-7 place-items-center rounded border border-line bg-paper text-ink-soft hover:text-ink disabled:opacity-40"
              >
                <ArrowDown className="size-3" aria-hidden="true" />
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onEdit(pkg)}
                className={buttonStyles({
                  variant: "secondary",
                  size: "sm",
                  className: "h-7 px-2 text-xs",
                })}
              >
                <Pencil className="size-3" aria-hidden="true" />
                {t("common.edit")}
              </button>
              <button
                type="button"
                disabled={busyId !== null}
                onClick={() => onToggle(pkg)}
                className={buttonStyles({
                  variant: "secondary",
                  size: "sm",
                  className: "h-7 px-2 text-xs",
                })}
              >
                <Power className="size-3" aria-hidden="true" />
                {pkg.isActive ? t("admin.action.disable") : t("admin.action.enable")}
              </button>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function PromoCodeCardsGrid({
  promos,
  timeZone,
  busyId,
  formatBenefit,
  onEdit,
  onToggle,
}: {
  promos: AdminPromoCode[];
  timeZone: string;
  busyId: string | null;
  formatBenefit: (promo: AdminPromoCode) => string;
  onEdit: (promo: AdminPromoCode) => void;
  onToggle: (promo: AdminPromoCode) => void;
}) {
  const { t, language } = useLanguage();

  if (promos.length === 0) {
    return (
      <div className="rounded-2xl border border-line bg-paper px-4 py-10 text-center text-sm text-ink-soft">
        {t("admin.promos.empty")}
      </div>
    );
  }

  return (
    <ul className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
      {promos.map((promo) => (
        <li
          key={promo.id}
          className="flex min-w-0 flex-col rounded-2xl border border-line bg-paper p-4 transition-all hover:border-ink/25 hover:shadow-[0_12px_32px_-20px_rgb(14_42_71/0.4)]"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate font-mono text-sm font-bold text-ink">{promo.code}</p>
              <p className="truncate text-xs text-ink-soft">
                {promo.appliesTo}
                {promo.tenantName && ` · ${promo.tenantName}`}
              </p>
            </div>
            <span
              className={cn(
                "shrink-0 rounded-full px-2 py-0.5 text-[0.6875rem] font-semibold",
                promo.isActive ? "bg-verified/10 text-verified" : "bg-surface text-ink-soft",
              )}
            >
              {promo.isActive ? t("admin.status.active") : t("admin.status.inactive")}
            </span>
          </div>

          <p className="mt-3 text-lg font-bold text-verified">{formatBenefit(promo)}</p>
          <p className="mt-1 text-xs tabular-nums text-ink-soft">
            {promo.redeemedCount} / {promo.maxRedemptions ?? "∞"}
            {promo.validUntil &&
              ` · ${formatDateTime(promo.validUntil, { language, timeZone })}`}
          </p>

          <div className="mt-auto flex items-center justify-end gap-1.5 border-t border-line/70 pt-3">
            <button
              type="button"
              onClick={() => onEdit(promo)}
              className={buttonStyles({
                variant: "secondary",
                size: "sm",
                className: "h-7 px-2 text-xs",
              })}
            >
              <Pencil className="size-3" aria-hidden="true" />
              {t("common.edit")}
            </button>
            <button
              type="button"
              disabled={busyId !== null}
              onClick={() => onToggle(promo)}
              className={buttonStyles({
                variant: "secondary",
                size: "sm",
                className: "h-7 px-2 text-xs",
              })}
            >
              <Power className="size-3" aria-hidden="true" />
              {promo.isActive ? t("admin.action.disable") : t("admin.action.enable")}
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}
