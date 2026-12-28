"use client";

import { Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AppDialog, dialogBody, dialogFooter } from "@/components/app/AppDialog";
import { buttonStyles } from "@/components/site/button-styles";
import { inputStyles } from "@/components/site/Field";
import { useLanguage } from "@/contexts/language";
import { MINOR_PER_CREDIT, minorToCredits, type TopupPackage } from "@/features/billing";
import type { CurrencyCode } from "@/lib/i18n/format";
import { cn } from "@/lib/utils";
import { upsertTopupPackageAction } from "../actions/packages";

interface TopupPackageDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currency: CurrencyCode;
  editing: TopupPackage | null;
  nextSortOrder: number;
  onSaved: () => void;
}

const MINOR_DIVISOR: Record<CurrencyCode, number> = {
  IDR: 1,
  USD: 100,
  EUR: 100,
  SGD: 100,
  GBP: 100,
};

function toDisplayMoney(minor: number, currency: CurrencyCode): string {
  const div = MINOR_DIVISOR[currency];
  return div === 1 ? String(minor) : (minor / div).toFixed(2);
}

/** Add or edit a dynamic top-up package in `/admin/packages`. */
export function TopupPackageDialog({
  open,
  onOpenChange,
  currency,
  editing,
  nextSortOrder,
  onSaved,
}: TopupPackageDialogProps) {
  const { t } = useLanguage();
  const minorPerCredit = MINOR_PER_CREDIT[currency];
  const moneyDivisor = MINOR_DIVISOR[currency];

  const [name, setName] = useState(editing?.name ?? "");
  const [description, setDescription] = useState(editing?.description ?? "");
  const [credits, setCredits] = useState(
    editing ? String(minorToCredits(editing.creditAmountMinor, currency)) : "100",
  );
  const [bonusCredits, setBonusCredits] = useState(
    editing ? String(minorToCredits(editing.bonusCreditMinor, currency)) : "0",
  );
  const [priceMajor, setPriceMajor] = useState(
    editing ? toDisplayMoney(editing.priceMinor, currency) : toDisplayMoney(100 * minorPerCredit, currency),
  );
  const [sortOrder, setSortOrder] = useState(String(editing?.sortOrder ?? nextSortOrder));
  const [isFeatured, setIsFeatured] = useState(editing?.isFeatured ?? false);
  const [isActive, setIsActive] = useState(editing?.isActive ?? true);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    const creditNum = Number.parseFloat(credits);
    const bonusNum = Number.parseFloat(bonusCredits || "0");
    const priceNum = Number.parseFloat(priceMajor);
    const orderNum = Number.parseInt(sortOrder || "0", 10);

    if (
      !name.trim() ||
      !Number.isFinite(creditNum) ||
      creditNum <= 0 ||
      !Number.isFinite(bonusNum) ||
      bonusNum < 0 ||
      !Number.isFinite(priceNum) ||
      priceNum <= 0
    ) {
      toast.error(t("admin.error.invalidInput"));
      return;
    }

    setBusy(true);
    const res = await upsertTopupPackageAction({
      id: editing?.id ?? null,
      currency,
      name: name.trim(),
      description: description.trim() || null,
      priceMinor: Math.round(priceNum * moneyDivisor),
      creditAmountMinor: Math.round(creditNum * minorPerCredit),
      bonusCreditMinor: Math.round(bonusNum * minorPerCredit),
      sortOrder: Number.isFinite(orderNum) ? Math.max(0, orderNum) : 0,
      isFeatured,
      isActive,
    });
    setBusy(false);

    if (!res.ok) {
      toast.error(t("admin.error.saveFailed"));
      return;
    }
    toast.success(t("admin.packages.saved"));
    onSaved();
    onOpenChange(false);
  }

  return (
    <AppDialog
      open={open}
      onOpenChange={(next) => !busy && onOpenChange(next)}
      title={editing ? t("admin.packages.editTitle") : t("admin.packages.createTitle")}
      description={t("admin.packages.dialogDesc", { currency })}
      size="sm"
    >
      <form onSubmit={(e) => void handleSubmit(e)}>
        <div className={cn(dialogBody, "space-y-3")}>
          <div>
            <label className="text-xs font-semibold text-ink">{t("admin.packages.name")}</label>
            <input
              type="text"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={cn(inputStyles, "mt-1 h-9 text-sm")}
              placeholder="Growth"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-ink">
              {t("admin.packages.description")}
            </label>
            <input
              type="text"
              maxLength={160}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={cn(inputStyles, "mt-1 h-9 text-sm")}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-ink">
                {t("admin.packages.credits")}
              </label>
              <input
                type="number"
                step="0.5"
                min="1"
                required
                value={credits}
                onChange={(e) => setCredits(e.target.value)}
                className={cn(inputStyles, "mt-1 h-9 text-sm")}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-ink">
                {t("admin.packages.bonusCredits")}
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                value={bonusCredits}
                onChange={(e) => setBonusCredits(e.target.value)}
                className={cn(inputStyles, "mt-1 h-9 text-sm")}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-ink">
                {t("admin.packages.price", { currency })}
              </label>
              <input
                type="number"
                step={moneyDivisor === 1 ? "1" : "0.01"}
                min={moneyDivisor === 1 ? "1" : "0.01"}
                required
                value={priceMajor}
                onChange={(e) => setPriceMajor(e.target.value)}
                className={cn(inputStyles, "mt-1 h-9 text-sm")}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-ink">
                {t("admin.packages.sortOrder")}
              </label>
              <input
                type="number"
                min="0"
                max="999"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className={cn(inputStyles, "mt-1 h-9 text-sm")}
              />
            </div>
          </div>

          <div className="flex items-center gap-5 pt-1 text-xs">
            <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-ink">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="size-4 rounded border-line accent-brand"
              />
              {t("admin.packages.featured")}
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-ink">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="size-4 rounded border-line accent-brand"
              />
              {t("admin.status.active")}
            </label>
          </div>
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
