"use client";

import { Gift, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { formatMoney, type CurrencyCode } from "@/lib/i18n/format";
import { claimWelcomeBonusAction } from "../actions";

interface WelcomeBonusBannerProps {
  slug: string;
  currency: CurrencyCode;
  bonusMinor: number;
}

/** One-click onboarding welcome bonus banner (10 free certificates, 1x per confirmed account). */
export function WelcomeBonusBanner({ slug, currency, bonusMinor }: WelcomeBonusBannerProps) {
  const { t, language } = useLanguage();
  const [busy, setBusy] = useState(false);

  async function handleClaim() {
    if (busy) return;
    setBusy(true);
    const res = await claimWelcomeBonusAction(slug);
    setBusy(false);
    if (res.ok) {
      toast.success(
        t("app.billing.welcomeClaimedToast", {
          amount: formatMoney(res.creditedMinor, currency, language),
        }),
      );
      return;
    }
    if (res.error === "already_claimed") {
      toast.info(t("app.billing.welcomeAlreadyClaimed"));
    } else if (res.error === "email_unconfirmed") {
      toast.error(t("app.org.emailUnconfirmed"));
    } else {
      toast.error(t("app.billing.welcomeClaimFailed"));
    }
  }

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-brand/30 bg-brand/5 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-3.5">
        <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand/15 text-brand-strong">
          <Gift className="size-5" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-ink sm:text-base">
            {t("app.billing.welcomeTitle")}
          </h2>
          <p className="mt-0.5 text-xs leading-relaxed text-ink-soft sm:text-sm">
            {t("app.billing.welcomeLead", {
              amount: formatMoney(bonusMinor, currency, language),
            })}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => void handleClaim()}
        disabled={busy}
        className={buttonStyles({ size: "sm", className: "w-full shrink-0 sm:w-auto" })}
      >
        {busy ? (
          <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
        ) : (
          <Gift className="size-4" aria-hidden="true" />
        )}
        {busy ? t("app.billing.claiming") : t("app.billing.claimWelcome")}
      </button>
    </section>
  );
}
