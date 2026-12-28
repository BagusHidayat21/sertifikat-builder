"use client";

import { useState } from "react";
import { toast } from "sonner";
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
import type { CurrencyCode } from "@/lib/i18n/format";
import { MINOR_PER_CREDIT } from "../pricing";
import type { TopupPackage } from "../types";
import type { AppliedTopupPromo } from "../components/TopUpPromoRow";

interface UseTopUpCheckoutOptions {
  tenantId: string;
  currency: CurrencyCode;
  taxRateBps: number;
  packages: TopupPackage[];
  verifying: boolean;
  t: (key: string) => string;
}

export function useTopUpCheckout({
  tenantId,
  currency,
  taxRateBps,
  packages,
  verifying,
  t,
}: UseTopUpCheckoutOptions) {
  const presets = TOPUP_PRESETS_MINOR[currency];
  const minMinor = MIN_TOPUP_MINOR[currency];
  const maxMinor = MAX_TOPUP_MINOR[currency];
  const minorPerCredit = MINOR_PER_CREDIT[currency];
  const defaultPkg = packages.find((p) => p.isFeatured) ?? packages[1] ?? packages[0] ?? null;

  const [selectedPackageId, setSelectedPackageId] = useState<string | null>(defaultPkg?.id ?? null);
  const [selectedMinor, setSelectedMinor] = useState<number>(
    defaultPkg?.priceMinor ?? presets[1] ?? presets[0],
  );
  const [customCredits, setCustomCredits] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<AppliedTopupPromo | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<MidtransPaymentMethod>("qris");
  const [vaBank, setVaBank] = useState<MidtransVaBank>("bca");
  const [ewalletChannel, setEwalletChannel] = useState<MidtransEwalletChannel>("gopay");
  const [activePayment, setActivePayment] = useState<MidtransCorePayment | null>(null);
  const [busy, setBusy] = useState(false);

  const selectedPkg =
    customCredits === "" && selectedPackageId
      ? (packages.find((p) => p.id === selectedPackageId) ?? null)
      : null;
  const priceMinor = selectedPkg ? selectedPkg.priceMinor : selectedMinor;
  const baseCreditMinor = selectedPkg ? selectedPkg.creditAmountMinor : selectedMinor;
  const packageBonusMinor = selectedPkg ? selectedPkg.bonusCreditMinor : 0;

  const activePromo =
    appliedPromo && appliedPromo.subtotalMinor === priceMinor ? appliedPromo : null;
  const promoBonusMinor = activePromo?.bonusCreditMinor ?? 0;
  const effectiveTaxBps = currency === "IDR" ? taxRateBps : 0;
  const breakdown = computeTopupBreakdown(
    currency,
    priceMinor,
    effectiveTaxBps,
    activePromo?.discountMinor ?? 0,
    paymentMethod,
    packageBonusMinor + promoBonusMinor,
    baseCreditMinor,
  );
  const outOfRange = !selectedPkg && (selectedMinor < minMinor || selectedMinor > maxMinor);

  function handleSelectPackage(pkg: TopupPackage) {
    setCustomCredits("");
    setSelectedPackageId(pkg.id);
    setSelectedMinor(pkg.priceMinor);
  }

  function handleSelectFallback(minor: number) {
    setCustomCredits("");
    setSelectedPackageId(null);
    setSelectedMinor(minor);
  }

  function handleCustomChange(raw: string) {
    setCustomCredits(raw);
    if (raw.trim() === "") {
      if (defaultPkg) {
        setSelectedPackageId(defaultPkg.id);
        setSelectedMinor(defaultPkg.priceMinor);
      }
      return;
    }
    setSelectedPackageId(null);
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
          subtotalMinor: priceMinor,
          packageId: selectedPkg?.id || undefined,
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

  return {
    presets,
    minMinor,
    maxMinor,
    minorPerCredit,
    selectedPackageId,
    selectedMinor,
    customCredits,
    priceMinor,
    packageBonusMinor,
    promoBonusMinor,
    activePromo,
    setAppliedPromo,
    paymentMethod,
    setPaymentMethod,
    vaBank,
    setVaBank,
    ewalletChannel,
    setEwalletChannel,
    activePayment,
    setActivePayment,
    busy,
    breakdown,
    outOfRange,
    handleSelectPackage,
    handleSelectFallback,
    handleCustomChange,
    handleCheckout,
  };
}
