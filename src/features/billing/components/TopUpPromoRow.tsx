"use client";

import { Tag } from "lucide-react";
import { useState } from "react";
import { inputStyles } from "@/components/site/Field";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { authFetch } from "@/lib/api/auth-fetch";
import { cn } from "@/lib/utils";

export interface AppliedTopupPromo {
  code: string;
  subtotalMinor: number;
  discountMinor: number;
  bonusCreditMinor: number;
}

interface TopUpPromoRowProps {
  tenantId: string;
  subtotalMinor: number;
  activePromo: AppliedTopupPromo | null;
  onPromoChange: (promo: AppliedTopupPromo | null) => void;
}

/** Compact 1-line promo code validator row inside `TopUpCard`. */
export function TopUpPromoRow({
  tenantId,
  subtotalMinor,
  activePromo,
  onPromoChange,
}: TopUpPromoRowProps) {
  const { t } = useLanguage();
  const [draftPromo, setDraftPromo] = useState("");
  const [promoError, setPromoError] = useState(false);
  const [promoBusy, setPromoBusy] = useState(false);

  async function handleApply(event: React.FormEvent) {
    event.preventDefault();
    const code = draftPromo.trim().toUpperCase();
    if (!code) {
      onPromoChange(null);
      setPromoError(false);
      return;
    }
    setPromoBusy(true);
    setPromoError(false);
    try {
      const res = await authFetch("/api/billing/topup/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tenantId, subtotalMinor, promoCode: code }),
      });
      const body = (await res.json().catch(() => null)) as {
        valid?: boolean;
        code?: string;
        discountMinor?: number;
        bonusCreditMinor?: number;
      } | null;
      if (res.ok && body?.valid) {
        onPromoChange({
          code: body.code || code,
          subtotalMinor,
          discountMinor: Number(body.discountMinor ?? 0),
          bonusCreditMinor: Number(body.bonusCreditMinor ?? 0),
        });
      } else {
        onPromoChange(null);
        setPromoError(true);
      }
    } catch {
      onPromoChange(null);
      setPromoError(true);
    } finally {
      setPromoBusy(false);
    }
  }

  return (
    <div>
      <form onSubmit={(e) => void handleApply(e)} className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Tag
            className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-soft"
            aria-hidden="true"
          />
          <input
            type="text"
            value={draftPromo}
            onChange={(e) => {
              setDraftPromo(e.target.value);
              if (promoError) setPromoError(false);
            }}
            placeholder={t("app.billing.promoPlaceholder")}
            className={cn(inputStyles, "h-9 w-full pl-8 pr-2.5 text-xs uppercase")}
          />
        </div>
        <button
          type="submit"
          disabled={promoBusy}
          className={buttonStyles({
            variant: "secondary",
            size: "sm",
            className: "h-9 shrink-0 text-xs",
          })}
        >
          {t("app.billing.promoApply")}
        </button>
      </form>
      {activePromo && (
        <p className="mt-1 text-xs font-medium text-verified">
          {t("app.billing.promoApplied", { code: activePromo.code })}
        </p>
      )}
      {promoError && (
        <p role="alert" className="mt-1 text-xs font-medium text-danger">
          {t("app.billing.promoInvalid")}
        </p>
      )}
    </div>
  );
}
