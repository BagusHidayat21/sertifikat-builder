"use client";

import type { computeTopupBreakdown } from "@/lib/billing/topup";
import { formatMoney, type CurrencyCode } from "@/lib/i18n/format";
import { formatCredits } from "../pricing";

type TopupBreakdown = ReturnType<typeof computeTopupBreakdown>;

interface TopUpBreakdownCardProps {
  breakdown: TopupBreakdown;
  currency: CurrencyCode;
  language: "id" | "en";
  packageBonusMinor: number;
  promoBonusMinor: number;
  t: (key: string) => string;
}

export function TopUpBreakdownCard({
  breakdown,
  currency,
  language,
  packageBonusMinor,
  promoBonusMinor,
  t,
}: TopUpBreakdownCardProps) {
  return (
    <dl className="space-y-1.5 rounded-xl border border-line bg-surface/50 p-3.5 text-xs">
      <div className="flex items-center justify-between gap-2">
        <dt className="text-ink-soft">{language === "id" ? "Kredit" : "Credits"}</dt>
        <dd className="font-semibold tabular-nums text-verified">
          +{formatCredits(breakdown.creditAmountMinor, currency, language)}
        </dd>
      </div>
      {packageBonusMinor > 0 && (
        <div className="flex items-center justify-between gap-2 text-verified">
          <dt>{t("app.billing.packageBonus")}</dt>
          <dd className="font-medium tabular-nums">
            +{formatCredits(packageBonusMinor, currency, language)}
          </dd>
        </div>
      )}
      {promoBonusMinor > 0 && (
        <div className="flex items-center justify-between gap-2 text-verified">
          <dt>{language === "id" ? "Bonus promo" : "Promo bonus"}</dt>
          <dd className="font-medium tabular-nums">
            +{formatCredits(promoBonusMinor, currency, language)}
          </dd>
        </div>
      )}
      <div className="flex items-center justify-between gap-2">
        <dt className="text-ink-soft">Subtotal</dt>
        <dd className="font-medium tabular-nums text-ink">
          {formatMoney(breakdown.subtotalMinor, currency, language)}
        </dd>
      </div>
      {breakdown.discountMinor > 0 && (
        <div className="flex items-center justify-between gap-2 text-verified">
          <dt>{t("app.billing.quote.discount")}</dt>
          <dd className="font-medium tabular-nums">
            -{formatMoney(breakdown.discountMinor, currency, language)}
          </dd>
        </div>
      )}
      {breakdown.taxMinor > 0 && (
        <div className="flex items-center justify-between gap-2">
          <dt className="text-ink-soft">{breakdown.taxLabel}</dt>
          <dd className="font-medium tabular-nums text-ink">
            {formatMoney(breakdown.taxMinor, currency, language)}
          </dd>
        </div>
      )}
      {breakdown.gatewayFeeMinor > 0 && (
        <div className="flex items-center justify-between gap-2">
          <dt className="text-ink-soft">
            {language === "id" ? "Biaya pembayaran" : "Payment fee"}
          </dt>
          <dd className="font-medium tabular-nums text-ink">
            {formatMoney(breakdown.gatewayFeeMinor, currency, language)}
          </dd>
        </div>
      )}
      <div className="flex items-center justify-between gap-2 border-t border-line pt-2 text-sm">
        <dt className="font-semibold text-ink">{t("app.billing.quote.total")}</dt>
        <dd className="font-bold tabular-nums text-ink">
          {formatMoney(breakdown.totalMinor, currency, language)}
        </dd>
      </div>
    </dl>
  );
}
