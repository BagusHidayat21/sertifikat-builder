"use client";

import Link from "next/link";
import { AlertTriangle, CheckCircle2, Gift, Loader2, Tag, Wallet } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { orgHref } from "@/components/app/nav";
import { inputStyles } from "@/components/site/Field";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { cn } from "@/lib/utils";
import { checkIssueQuoteAction, claimWelcomeBonusAction } from "../actions";
import { formatCredits } from "../pricing";
import type { IssueQuote } from "../types";

interface IssueQuoteCardProps {
  slug: string;
  count: number;
  promoCode: string;
  onPromoCodeChange: (code: string) => void;
  onQuoteChange: (quote: IssueQuote | null) => void;
}

/**
 * Live cost & wallet balance check inside the Issue Wizard's Review step:
 * shows unit rate, promo discount, total cost, and blocks issuance cleanly if balance is short.
 */
export function IssueQuoteCard({
  slug,
  count,
  promoCode,
  onPromoCodeChange,
  onQuoteChange,
}: IssueQuoteCardProps) {
  const { t, language } = useLanguage();
  const [draftPromo, setDraftPromo] = useState(promoCode);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [result, setResult] = useState<{ key: string; quote: IssueQuote | null } | null>(null);
  const [claiming, setClaiming] = useState(false);

  const requestKey = `${slug}:${count}:${promoCode}:${refreshNonce}`;
  const quote = result?.quote ?? null;
  const loading = count > 0 && result?.key !== requestKey;

  useEffect(() => {
    if (count <= 0) return;
    let cancelled = false;

    void checkIssueQuoteAction(slug, {
      count,
      promoCode: promoCode || undefined,
    }).then((res) => {
      if (cancelled) return;
      const nextQuote = res.ok ? res.quote : null;
      setResult({ key: requestKey, quote: nextQuote });
      onQuoteChange(nextQuote);
    });

    return () => {
      cancelled = true;
    };
  }, [slug, count, promoCode, requestKey, onQuoteChange]);

  async function handleClaimBonus() {
    if (claiming) return;
    setClaiming(true);
    const res = await claimWelcomeBonusAction(slug);
    setClaiming(false);
    if (res.ok) {
      toast.success(
        t("app.billing.welcomeClaimedToast", {
          amount: formatCredits(res.creditedMinor, quote?.currency ?? "IDR", language),
        }),
      );
      setRefreshNonce((n) => n + 1);
    } else {
      toast.error(t("app.billing.welcomeClaimFailed"));
    }
  }

  function applyPromo(event: React.FormEvent) {
    event.preventDefault();
    onPromoCodeChange(draftPromo.trim().toUpperCase());
  }

  return (
    <div className="rounded-xl border border-line bg-paper p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
          <Wallet className="size-4 text-brand-strong" aria-hidden="true" />
          {t("app.billing.quote.title")}
        </h3>
        {loading && (
          <Loader2
            className="size-3.5 animate-spin text-ink-soft motion-reduce:animate-none"
            aria-hidden="true"
          />
        )}
      </div>

      {!quote ? (
        <p className="mt-2 text-xs text-ink-soft">
          {loading ? t("app.billing.quote.loading") : t("app.billing.quote.unavailable")}
        </p>
      ) : quote.billingExempt ? (
        <div className="mt-2.5 flex items-center gap-2 rounded-lg bg-verified/10 px-3 py-2 text-xs font-medium text-verified">
          <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
          <span>{t("app.billing.quote.exempt")}</span>
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          <dl className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-ink-soft">{t("app.billing.quote.rate", { count })}</dt>
              <dd className="font-medium tabular-nums text-ink">
                {formatCredits(quote.unitPriceMinor, quote.currency, language)} × {count}
              </dd>
            </div>
            {quote.discountPerUnit > 0 && (
              <div className="flex items-center justify-between gap-2 text-verified">
                <dt>{t("app.billing.quote.discount")}</dt>
                <dd className="font-medium tabular-nums">
                  -{formatCredits(quote.discountPerUnit * count, quote.currency, language)}
                </dd>
              </div>
            )}
            <div className="flex items-center justify-between gap-2 border-t border-line pt-1.5 text-sm">
              <dt className="font-semibold text-ink">{t("app.billing.quote.total")}</dt>
              <dd className="font-bold tabular-nums text-ink">
                {formatCredits(quote.totalCostMinor, quote.currency, language)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-ink-soft">{t("app.billing.quote.balance")}</dt>
              <dd
                className={cn(
                  "font-semibold tabular-nums",
                  quote.sufficient ? "text-verified" : "text-danger",
                )}
              >
                {formatCredits(quote.balanceMinor, quote.currency, language)}
              </dd>
            </div>
          </dl>

          {/* Optional promo code */}
          <form onSubmit={applyPromo} className="flex items-center gap-1.5">
            <div className="relative flex-1">
              <Tag
                className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-soft"
                aria-hidden="true"
              />
              <input
                type="text"
                value={draftPromo}
                onChange={(e) => setDraftPromo(e.target.value)}
                placeholder={t("app.billing.promoPlaceholder")}
                className={cn(inputStyles, "h-8 pl-8 pr-2.5 text-xs uppercase")}
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className={buttonStyles({
                variant: "secondary",
                size: "sm",
                className: "h-8 text-xs",
              })}
            >
              {t("app.billing.promoApply")}
            </button>
          </form>
          {promoCode && quote.promoValid && (
            <p className="text-xs font-medium text-verified">
              {t("app.billing.promoApplied", { code: promoCode })}
            </p>
          )}
          {promoCode && !quote.promoValid && quote.promoError && (
            <p role="alert" className="text-xs font-medium text-danger">
              {t("app.billing.promoInvalid")}
            </p>
          )}

          {!quote.sufficient && (
            <div
              role="alert"
              className="space-y-2 rounded-lg border border-danger/30 bg-danger/5 p-3 text-xs"
            >
              <p className="flex items-start gap-2 font-semibold text-danger">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>
                  {t("app.billing.quote.shortfall", {
                    shortfall: formatCredits(quote.shortfallMinor, quote.currency, language),
                  })}
                </span>
              </p>
              <div className="flex flex-wrap gap-2">
                {quote.canClaimWelcome && (
                  <button
                    type="button"
                    onClick={() => void handleClaimBonus()}
                    disabled={claiming}
                    className={buttonStyles({ size: "sm", className: "h-8 text-xs" })}
                  >
                    {claiming ? (
                      <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Gift className="size-3.5" aria-hidden="true" />
                    )}
                    {t("app.billing.claimWelcomeShort")}
                  </button>
                )}
                <Link
                  href={orgHref(slug, "billing")}
                  className={buttonStyles({
                    variant: quote.canClaimWelcome ? "secondary" : "primary",
                    size: "sm",
                    className: "h-8 text-xs",
                  })}
                >
                  {t("app.billing.openBilling")}
                </Link>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
