"use client";

import { useLanguage } from "@/contexts/language";
import { formatMoney, type CurrencyCode } from "@/lib/i18n/format";
import { cn } from "@/lib/utils";
import { formatCredits } from "../pricing";
import type { TopupPackage } from "../types";

interface TopUpPackageGridProps {
  currency: CurrencyCode;
  packages: TopupPackage[];
  fallbackPresets: readonly number[];
  selectedPackageId: string | null;
  selectedMinor: number;
  isCustomActive: boolean;
  onSelectPackage: (pkg: TopupPackage) => void;
  onSelectFallback: (minor: number) => void;
}

/** Dynamic admin-configured top-up package grid (falls back to default presets if none exist). */
export function TopUpPackageGrid({
  currency,
  packages,
  fallbackPresets,
  selectedPackageId,
  selectedMinor,
  isCustomActive,
  onSelectPackage,
  onSelectFallback,
}: TopUpPackageGridProps) {
  const { t, language } = useLanguage();

  if (packages.length === 0) {
    return (
      <div className="grid grid-cols-2 gap-2">
        {fallbackPresets.map((presetMinor) => {
          const active = !isCustomActive && selectedMinor === presetMinor;
          return (
            <button
              key={presetMinor}
              type="button"
              onClick={() => onSelectFallback(presetMinor)}
              className={cn(
                "rounded-xl border px-3 py-2 text-left text-xs transition-colors",
                active
                  ? "border-brand bg-brand/10 text-brand-strong"
                  : "border-line bg-paper text-ink hover:border-ink/30",
              )}
            >
              <span className="block font-bold tabular-nums">
                {formatCredits(presetMinor, currency, language)}
              </span>
              <span className="block text-[0.6875rem] tabular-nums text-ink-soft">
                {formatMoney(presetMinor, currency, language)}
              </span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-2">
      {packages.map((pkg) => {
        const active = !isCustomActive && selectedPackageId === pkg.id;
        return (
          <button
            key={pkg.id}
            type="button"
            onClick={() => onSelectPackage(pkg)}
            className={cn(
              "relative rounded-xl border px-3 py-2.5 text-left text-xs transition-colors",
              active
                ? "border-brand bg-brand/10 text-brand-strong"
                : pkg.isFeatured
                  ? "border-brand/40 bg-paper text-ink hover:border-brand"
                  : "border-line bg-paper text-ink hover:border-ink/30",
            )}
          >
            <span className="flex items-center justify-between gap-1.5">
              <span className="truncate font-semibold text-ink">{pkg.name}</span>
              {pkg.isFeatured && (
                <span className="shrink-0 rounded bg-brand/15 px-1.5 py-0.5 text-[0.625rem] font-semibold text-brand-strong">
                  {t("app.billing.packageFeatured")}
                </span>
              )}
            </span>
            <span className="mt-0.5 block font-bold tabular-nums text-ink">
              {formatCredits(pkg.creditAmountMinor, currency, language)}
              {pkg.bonusCreditMinor > 0 && (
                <span className="ml-1 text-[0.6875rem] font-semibold text-verified">
                  +{formatCredits(pkg.bonusCreditMinor, currency, language)}
                </span>
              )}
            </span>
            <span className="mt-0.5 block text-[0.6875rem] tabular-nums text-ink-soft">
              {formatMoney(pkg.priceMinor, currency, language)}
            </span>
          </button>
        );
      })}
    </div>
  );
}
