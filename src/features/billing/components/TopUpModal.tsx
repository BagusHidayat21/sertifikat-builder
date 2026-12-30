"use client";

import { CreditCard, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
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
import type { CurrencyCode } from "@/lib/i18n/format";
import { cn } from "@/lib/utils";
import { useTopUpCheckout } from "../hooks/useTopUpCheckout";
import { useTopupReturnSync } from "../hooks/useTopupReturnSync";
import type { TopupPackage } from "../types";
import { MidtransPaymentStep } from "./MidtransPaymentStep";
import { TopUpBreakdownCard } from "./TopUpBreakdownCard";
import { TopUpMethodSelector } from "./TopUpMethodSelector";
import { TopUpPackageGrid } from "./TopUpPackageGrid";
import { TopUpPromoRow } from "./TopUpPromoRow";

interface TopUpModalProps {
  tenantId: string;
  slug: string;
  currency: CurrencyCode;
  taxRateBps: number;
  packages: TopupPackage[];
}

/**
 * Header-triggered Top-Up modal backed by dynamic `public.topup_packages` plus custom credit input.
 * Handles Midtrans Core/Snap & PayPal checkout and automatic return sync.
 */
export function TopUpModal({ tenantId, slug, currency, taxRateBps, packages }: TopUpModalProps) {
  const { t, language } = useLanguage();
  const router = useRouter();
  const { verifying } = useTopupReturnSync(slug);
  const [open, setOpen] = useState(false);

  const checkout = useTopUpCheckout({
    tenantId,
    currency,
    taxRateBps,
    packages,
    verifying,
    t,
  });

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) checkout.setActivePayment(null);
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
            {checkout.activePayment
              ? language === "id"
                ? "Selesaikan pembayaran"
                : "Complete payment"
              : t("app.billing.topupTitle")}
          </DialogTitle>
          {!checkout.activePayment && (
            <p className="text-xs text-ink-soft">
              {t(currency === "IDR" ? "app.billing.topupLeadIdr" : "app.billing.topupLeadGlobal")}
            </p>
          )}
        </DialogHeader>

        {checkout.activePayment ? (
          <MidtransPaymentStep
            payment={checkout.activePayment}
            currency={currency}
            onPaid={() => {
              checkout.setActivePayment(null);
              setOpen(false);
              router.refresh();
            }}
            onCancelled={() => checkout.setActivePayment(null)}
          />
        ) : (
          <>
            <TopUpPackageGrid
              currency={currency}
              packages={packages}
              fallbackPresets={checkout.presets}
              selectedPackageId={checkout.selectedPackageId}
              selectedMinor={checkout.selectedMinor}
              isCustomActive={checkout.customCredits !== ""}
              onSelectPackage={checkout.handleSelectPackage}
              onSelectFallback={checkout.handleSelectFallback}
            />

            <input
              type="number"
              min={Math.ceil(checkout.minMinor / checkout.minorPerCredit)}
              max={Math.floor(checkout.maxMinor / checkout.minorPerCredit)}
              step={1}
              inputMode="numeric"
              value={checkout.customCredits}
              onChange={(e) => checkout.handleCustomChange(e.target.value)}
              placeholder={t("app.billing.topupCustomPlaceholder")}
              aria-label={t("app.billing.topupCustomPlaceholder")}
              className={cn(inputStyles, "h-9 w-full text-xs")}
            />

            <TopUpPromoRow
              tenantId={tenantId}
              subtotalMinor={checkout.priceMinor}
              activePromo={checkout.activePromo}
              onPromoChange={checkout.setAppliedPromo}
            />

            {currency === "IDR" && (
              <TopUpMethodSelector
                paymentMethod={checkout.paymentMethod}
                onPaymentMethodChange={checkout.setPaymentMethod}
                vaBank={checkout.vaBank}
                onVaBankChange={checkout.setVaBank}
                ewalletChannel={checkout.ewalletChannel}
                onEwalletChannelChange={checkout.setEwalletChannel}
              />
            )}

            <TopUpBreakdownCard
              breakdown={checkout.breakdown}
              currency={currency}
              language={language}
              packageBonusMinor={checkout.packageBonusMinor}
              promoBonusMinor={checkout.promoBonusMinor}
              t={t}
            />

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => void checkout.handleCheckout()}
                disabled={checkout.busy || verifying || checkout.outOfRange}
                className={buttonStyles({ size: "sm", className: "h-9" })}
              >
                {checkout.busy && (
                  <Loader2
                    className="size-4 animate-spin motion-reduce:animate-none"
                    aria-hidden="true"
                  />
                )}
                {checkout.busy ? t("app.billing.topupRedirecting") : t("app.billing.topupPayNow")}
              </button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
