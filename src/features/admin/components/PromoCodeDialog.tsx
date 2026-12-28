"use client";

import { Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AppDialog, dialogBody, dialogFooter } from "@/components/app/AppDialog";
import { buttonStyles } from "@/components/site/button-styles";
import { inputStyles } from "@/components/site/Field";
import { useLanguage } from "@/contexts/language";
import { CURRENCY_OPTIONS } from "@/features/billing";
import type { TopupPromoDiscountType } from "@/lib/billing/topup";
import type { CurrencyCode } from "@/lib/i18n/format";
import { cn } from "@/lib/utils";
import { upsertPromoCodeAction } from "../actions/promos";
import type { AdminPromoCode, PromoScope } from "../types";

interface PromoCodeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: AdminPromoCode | null;
  onSaved: () => void;
}

function toDatetimeLocal(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 16);
}

/** Add or edit a promo code in `/admin/promos`. */
export function PromoCodeDialog({ open, onOpenChange, editing, onSaved }: PromoCodeDialogProps) {
  const { t } = useLanguage();
  const [code, setCode] = useState(editing?.code ?? "");
  const [appliesTo, setAppliesTo] = useState<PromoScope>(editing?.appliesTo ?? "topup");
  const [discountType, setDiscountType] = useState<TopupPromoDiscountType>(
    editing?.discountType ?? "percent",
  );
  const [discountValue, setDiscountValue] = useState(String(editing?.discountValue ?? 20));
  const [currency, setCurrency] = useState<string>(editing?.currency ?? "");
  const [maxRedemptions, setMaxRedemptions] = useState(
    editing?.maxRedemptions ? String(editing.maxRedemptions) : "",
  );
  const [validUntil, setValidUntil] = useState(toDatetimeLocal(editing?.validUntil));
  const [isActive, setIsActive] = useState(editing?.isActive ?? true);
  const [busy, setBusy] = useState(false);

  const needsCurrency = discountType === "fixed_minor" || discountType === "bonus_fixed_minor";

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    const val = Number.parseInt(discountValue, 10);
    const maxR = maxRedemptions.trim() ? Number.parseInt(maxRedemptions, 10) : null;

    if (!code.trim() || !Number.isFinite(val) || val <= 0) {
      toast.error(t("admin.error.invalidInput"));
      return;
    }
    if (needsCurrency && !currency) {
      toast.error(t("admin.promos.currencyRequired"));
      return;
    }

    setBusy(true);
    const res = await upsertPromoCodeAction({
      id: editing?.id ?? null,
      code: code.trim().toUpperCase(),
      appliesTo,
      discountType,
      discountValue: val,
      currency: currency ? (currency as CurrencyCode) : null,
      maxRedemptions: maxR && Number.isFinite(maxR) ? maxR : null,
      validFrom: editing?.validFrom ?? new Date().toISOString(),
      validUntil: validUntil ? new Date(validUntil).toISOString() : null,
      tenantId: editing?.tenantId ?? null,
      isActive,
    });
    setBusy(false);

    if (!res.ok) {
      toast.error(
        res.error === "duplicate" ? t("admin.promos.duplicate") : t("admin.error.saveFailed"),
      );
      return;
    }
    toast.success(t("admin.promos.saved"));
    onSaved();
    onOpenChange(false);
  }

  return (
    <AppDialog
      open={open}
      onOpenChange={(next) => !busy && onOpenChange(next)}
      title={editing ? t("admin.promos.editTitle") : t("admin.promos.createTitle")}
      size="sm"
    >
      <form onSubmit={(e) => void handleSubmit(e)}>
        <div className={cn(dialogBody, "space-y-3")}>
          <div>
            <label className="text-xs font-semibold text-ink">{t("admin.promos.code")}</label>
            <input
              type="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="DOUBLE2X"
              className={cn(inputStyles, "mt-1 h-9 font-mono text-sm uppercase")}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-ink">{t("admin.promos.scope")}</label>
              <select
                value={appliesTo}
                onChange={(e) => setAppliesTo(e.target.value as PromoScope)}
                className={cn(inputStyles, "mt-1 h-9 text-xs")}
              >
                <option value="topup">topup</option>
                <option value="issue">issue</option>
                <option value="renewal">renewal</option>
                <option value="all">all</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-ink">{t("admin.promos.type")}</label>
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value as TopupPromoDiscountType)}
                className={cn(inputStyles, "mt-1 h-9 text-xs")}
              >
                <option value="percent">{t("admin.promos.typePercent")}</option>
                <option value="fixed_minor">{t("admin.promos.typeFixed")}</option>
                <option value="bonus_percent">{t("admin.promos.typeBonusPercent")}</option>
                <option value="bonus_fixed_minor">{t("admin.promos.typeBonusFixed")}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-ink">{t("admin.promos.value")}</label>
              <input
                type="number"
                min="1"
                required
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                className={cn(inputStyles, "mt-1 h-9 text-sm")}
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-ink">
                {t("admin.col.currency")}
                {needsCurrency ? " *" : ""}
              </label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className={cn(inputStyles, "mt-1 h-9 text-xs")}
              >
                <option value="">{t("admin.promos.anyCurrency")}</option>
                {CURRENCY_OPTIONS.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-ink">
                {t("admin.promos.maxRedemptions")}
              </label>
              <input
                type="number"
                min="1"
                value={maxRedemptions}
                onChange={(e) => setMaxRedemptions(e.target.value)}
                placeholder="∞"
                className={cn(inputStyles, "mt-1 h-9 text-sm")}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-ink">
                {t("admin.promos.validUntil")}
              </label>
              <input
                type="datetime-local"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
                className={cn(inputStyles, "mt-1 h-9 text-xs")}
              />
            </div>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 pt-1 text-xs font-medium text-ink">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="size-4 rounded border-line accent-brand"
            />
            {t("admin.status.active")}
          </label>
        </div>

        <div className={dialogFooter}>
          <button
            type="button"
            disabled={busy}
            onClick={() => onOpenChange(false)}
            className={buttonStyles({ variant: "secondary", size: "sm" })}
          >
            {t("common.cancel")}
          </button>
          <button type="submit" disabled={busy} className={buttonStyles({ size: "sm" })}>
            {busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            {t("common.save")}
          </button>
        </div>
      </form>
    </AppDialog>
  );
}
