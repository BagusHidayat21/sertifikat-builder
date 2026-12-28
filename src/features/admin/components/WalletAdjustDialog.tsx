"use client";

import { Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AppDialog, dialogBody, dialogFooter } from "@/components/app/AppDialog";
import { buttonStyles } from "@/components/site/button-styles";
import { inputStyles } from "@/components/site/Field";
import { useLanguage } from "@/contexts/language";
import { formatCredits, MINOR_PER_CREDIT } from "@/features/billing";
import { cn } from "@/lib/utils";
import { adjustTenantWalletAction } from "../actions/tenants";
import type { AdminTenantRow } from "../types";

interface WalletAdjustDialogProps {
  tenant: AdminTenantRow | null;
  onClose: () => void;
  onSaved: () => void;
}

/** Manual credit/debit wallet adjustment dialog (`admin_adjust_wallet` RPC). */
export function WalletAdjustDialog({ tenant, onClose, onSaved }: WalletAdjustDialogProps) {
  const { t, language } = useLanguage();
  const [direction, setDirection] = useState<"credit" | "debit">("credit");
  const [credits, setCredits] = useState("10");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  if (!tenant) return null;

  const minorPerCredit = MINOR_PER_CREDIT[tenant.currency];

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!tenant || busy) return;
    const num = Number.parseFloat(credits);
    if (!Number.isFinite(num) || num <= 0 || reason.trim().length < 3) {
      toast.error(t("admin.error.invalidInput"));
      return;
    }
    const delta = Math.round(num * minorPerCredit) * (direction === "debit" ? -1 : 1);
    setBusy(true);
    const res = await adjustTenantWalletAction({
      tenantId: tenant.id,
      amountMinor: delta,
      reason: reason.trim(),
    });
    setBusy(false);

    if (!res.ok) {
      toast.error(
        res.error === "insufficient_credits"
          ? t("admin.tenants.insufficientBalance")
          : t("admin.error.saveFailed"),
      );
      return;
    }
    toast.success(t("admin.tenants.walletAdjusted"));
    onSaved();
    onClose();
  }

  return (
    <AppDialog
      open={Boolean(tenant)}
      onOpenChange={(next) => !next && !busy && onClose()}
      title={t("admin.tenants.adjustWalletTitle")}
      description={`${tenant.name} · ${formatCredits(tenant.balanceMinor, tenant.currency, language)}`}
      size="sm"
    >
      <form onSubmit={(e) => void handleSubmit(e)}>
        <div className={cn(dialogBody, "space-y-3")}>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setDirection("credit")}
              className={cn(
                "rounded-lg border px-3 py-2 text-xs font-semibold transition-colors",
                direction === "credit"
                  ? "border-verified bg-verified/10 text-verified"
                  : "border-line bg-paper text-ink-soft",
              )}
            >
              {t("admin.tenants.addCredits")}
            </button>
            <button
              type="button"
              onClick={() => setDirection("debit")}
              className={cn(
                "rounded-lg border px-3 py-2 text-xs font-semibold transition-colors",
                direction === "debit"
                  ? "border-danger bg-danger/10 text-danger"
                  : "border-line bg-paper text-ink-soft",
              )}
            >
              {t("admin.tenants.deductCredits")}
            </button>
          </div>

          <div>
            <label className="text-xs font-semibold text-ink">{t("admin.packages.credits")}</label>
            <input
              type="number"
              min="0.5"
              step="0.5"
              required
              value={credits}
              onChange={(e) => setCredits(e.target.value)}
              className={cn(inputStyles, "mt-1 h-9 text-sm")}
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-ink">{t("admin.tenants.reason")}</label>
            <textarea
              required
              minLength={3}
              maxLength={240}
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={t("admin.tenants.reasonPlaceholder")}
              className={cn(inputStyles, "mt-1 h-auto py-2 text-xs")}
            />
          </div>
        </div>

        <div className={dialogFooter}>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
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
