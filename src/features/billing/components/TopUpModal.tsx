"use client";

import { CreditCard, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { inputStyles } from "@/components/site/Field";
import { buttonStyles } from "@/components/site/button-styles";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useLanguage } from "@/contexts/language";
import { authFetch } from "@/lib/api/auth-fetch";
import type {
  MidtransCorePayment,
  MidtransEwalletChannel,
  MidtransVaBank,
} from "@/lib/billing/gateways/midtrans-core";
import {
  computeTopupBreakdown,
  MAX_TOPUP_MINOR,
  MIN_TOPUP_MINOR,
  TOPUP_PRESETS_MINOR,
  type MidtransPaymentMethod,
} from "@/lib/billing/topup";
import { formatMoney, type CurrencyCode } from "@/lib/i18n/format";
import { cn } from "@/lib/utils";
import { useTopupReturnSync } from "../hooks/useTopupReturnSync";
import { formatCredits, MINOR_PER_CREDIT } from "../pricing";
import { MidtransPaymentStep } from "./MidtransPaymentStep";
import { TopUpMethodSelector } from "./TopUpMethodSelector";
import { TopUpPromoRow, type AppliedTopupPromo } from "./TopUpPromoRow";

interface TopUpModalProps {
  tenantId: string;
  slug: string;
  currency: CurrencyCode;
  taxRateBps: number;
}

/**
 * Header-triggered Top-Up modal (DeepSeek API / Claude Console style).
 * Keeps `/org/[org]/billing` clean while handling Midtrans & PayPal return sync automatically.
 */
export function TopUpModal({ tenantId, slug, currency, taxRateBps }: TopUpModalProps) {
  const { t, language } = useLanguage();
  const router = useRouter();
  const { verifying } = useTopupReturnSync(slug);

  const presets = TOPUP_PRESETS_MINOR[currency];
  const minMinor = MIN_TOPUP_MINOR[currency];
  const maxMinor = MAX_TOPUP_MINOR[currency];
  const minorPerCredit = MINOR_PER_CREDIT[currency];

  const [open, setOpen] = useState(false);
  const [selectedMinor, setSelectedMinor] = useState<number>(presets[1] ?? presets[0]);
  const [customCredits, setCustomCredits] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<AppliedTopupPromo | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<MidtransPaymentMethod>("qris");
  const [vaBank, setVaBank] = useState<MidtransVaBank>("bca");
  const [ewalletChannel, setEwalletChannel] = useState<MidtransEwalletChannel>("gopay");
  const [activePayment, setActivePayment] = useState<MidtransCorePayment | null>(null);
  const [busy, setBusy] = useState(false);

  const activePromo =
    appliedPromo && appliedPromo.subtotalMinor === selectedMinor ? appliedPromo : null;
  const effectiveTaxBps = currency === "IDR" ? taxRateBps : 0;
  const breakdown = computeTopupBreakdown(
    currency,
    selectedMinor,
    effectiveTaxBps,
    activePromo?.discountMinor ?? 0,
    paymentMethod,
    activePromo?.bonusCreditMinor ?? 0,
  );
  const outOfRange = selectedMinor < minMinor || selectedMinor > maxMinor;

  function handleCustomChange(raw: string) {
    setCustomCredits(raw);
    const credits = Number.parseInt(raw, 10);
    if (Number.isFinite(credits) && credits > 0) {
      setSelectedMinor(Math.round(credits * minorPerCredit));
    }
  }

  async function handleCheckout() {
    if (busy || verifying || outOfRange) return;
    setBusy(true);
    try {
      const res = await authFetch("/api/billing/topup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantId,
          subtotalMinor: selectedMinor,
          promoCode: activePromo?.code || undefined,
          paymentMethod: currency === "IDR" ? paymentMethod : undefined,
          vaBank: currency === "IDR" && paymentMethod === "va" ? vaBank : undefined,
          ewalletChannel:
            currency === "IDR" && paymentMethod === "ewallet" ? ewalletChannel : undefined,
        }),
      });
      const body = (await res.json().catch(() => null)) as {
        ok?: boolean;
        mode?: "core" | "redirect";
        payment?: MidtransCorePayment;
        redirectUrl?: string;
        error?: string;
      } | null;

      if (!res.ok || !body?.ok) {
        toast.error(
          res.status === 503
            ? t("app.billing.topupNotConfigured")
            : body?.error || t("app.billing.topupFailed"),
        );
        return;
      }
      if (body.mode === "core" && body.payment) {
        setActivePayment(body.payment);
        return;
      }
      if (!body.redirectUrl) {
        toast.error(t("app.billing.topupFailed"));
        return;
      }
      window.location.assign(body.redirectUrl);
    } catch {
      toast.error(t("app.billing.topupFailed"));
    } finally {
      setBusy(false);
    }
  }

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) {
      setActivePayment(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <button
          type="button"
          disabled={verifying}
          className={buttonStyles({ size: "sm", className: "h-9 gap-1.5" })}
        >
          {verifying ? (
            <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          ) : (
            <CreditCard className="size-4" aria-hidden="true" />
          )}
          {t("app.billing.topupTitle")}
        </button>
      </DialogTrigger>

      <DialogContent className="w-[calc(100vw-2rem)] max-w-md gap-4 rounded-2xl p-5">
        <DialogHeader className="space-y-1 pr-6 text-left">
          <DialogTitle className="text-base font-bold text-ink">
            {activePayment ? (language === "id" ? "Selesaikan pembayaran" : "Complete payment") : t("app.billing.topupTitle")}
          </DialogTitle>
          {!activePayment && <p className="text-xs text-ink-soft">{t(currency === "IDR" ? "app.billing.topupLeadIdr" : "app.billing.topupLeadGlobal")}</p>}
        </DialogHeader>

        {activePayment ? (
          <MidtransPaymentStep
            payment={activePayment}
            currency={currency}
            onPaid={() => { setActivePayment(null); setOpen(false); router.refresh(); }}
            onCancelled={() => setActivePayment(null)}
          />
        ) : (
          <>
        <div className="grid grid-cols-2 gap-2">
          {presets.map((presetMinor) => {
            const active = customCredits === "" && selectedMinor === presetMinor;
            return (
              <button
                key={presetMinor}
                type="button"
                onClick={() => {
                  setCustomCredits("");
                  setSelectedMinor(presetMinor);
                }}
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

        <input
          type="number"
          min={Math.ceil(minMinor / minorPerCredit)}
          max={Math.floor(maxMinor / minorPerCredit)}
          step={1}
          inputMode="numeric"
          value={customCredits}
          onChange={(e) => handleCustomChange(e.target.value)}
          placeholder={t("app.billing.topupCustomPlaceholder")}
          aria-label={t("app.billing.topupCustomPlaceholder")}
          className={cn(inputStyles, "h-9 w-full text-xs")}
        />

        <TopUpPromoRow
          tenantId={tenantId}
          subtotalMinor={selectedMinor}
          activePromo={activePromo}
          onPromoChange={setAppliedPromo}
        />

        {currency === "IDR" && (
          <TopUpMethodSelector
            paymentMethod={paymentMethod}
            onPaymentMethodChange={setPaymentMethod}
            vaBank={vaBank}
            onVaBankChange={setVaBank}
            ewalletChannel={ewalletChannel}
            onEwalletChannelChange={setEwalletChannel}
          />
        )}

        <dl className="space-y-1.5 rounded-xl border border-line bg-surface/50 p-3.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <dt className="text-ink-soft">{language === "id" ? "Kredit" : "Credits"}</dt>
            <dd className="font-semibold tabular-nums text-verified">+{formatCredits(breakdown.creditAmountMinor, currency, language)}</dd>
          </div>
          {breakdown.bonusCreditMinor > 0 && (
            <div className="flex items-center justify-between gap-2 text-verified">
              <dt>{language === "id" ? "Bonus promo" : "Promo bonus"}</dt>
              <dd className="font-medium tabular-nums">+{formatCredits(breakdown.bonusCreditMinor, currency, language)}</dd>
            </div>
          )}
          <div className="flex items-center justify-between gap-2">
            <dt className="text-ink-soft">Subtotal</dt>
            <dd className="font-medium tabular-nums text-ink">{formatMoney(breakdown.subtotalMinor, currency, language)}</dd>
          </div>
          {breakdown.discountMinor > 0 && (
            <div className="flex items-center justify-between gap-2 text-verified">
              <dt>{t("app.billing.quote.discount")}</dt>
              <dd className="font-medium tabular-nums">-{formatMoney(breakdown.discountMinor, currency, language)}</dd>
            </div>
          )}
          {breakdown.taxMinor > 0 && (
            <div className="flex items-center justify-between gap-2">
              <dt className="text-ink-soft">{breakdown.taxLabel}</dt>
              <dd className="font-medium tabular-nums text-ink">{formatMoney(breakdown.taxMinor, currency, language)}</dd>
            </div>
          )}
          {breakdown.gatewayFeeMinor > 0 && (
            <div className="flex items-center justify-between gap-2">
              <dt className="text-ink-soft">{language === "id" ? "Biaya pembayaran" : "Payment fee"}</dt>
              <dd className="font-medium tabular-nums text-ink">{formatMoney(breakdown.gatewayFeeMinor, currency, language)}</dd>
            </div>
          )}
          <div className="flex items-center justify-between gap-2 border-t border-line pt-2 text-sm">
            <dt className="font-semibold text-ink">{t("app.billing.quote.total")}</dt>
            <dd className="font-bold tabular-nums text-ink">{formatMoney(breakdown.totalMinor, currency, language)}</dd>
          </div>
        </dl>

        <button
          type="button"
          onClick={() => void handleCheckout()}
          disabled={busy || verifying || outOfRange}
          className={buttonStyles({ size: "sm", className: "h-9 w-full" })}
        >
          {busy && (
            <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          )}
          {busy ? t("app.billing.topupRedirecting") : t("app.billing.topupPayNow")}
        </button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
