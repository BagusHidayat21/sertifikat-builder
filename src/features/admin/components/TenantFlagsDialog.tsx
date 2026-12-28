"use client";

import { Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AppDialog, dialogBody, dialogFooter } from "@/components/app/AppDialog";
import { buttonStyles } from "@/components/site/button-styles";
import { inputStyles } from "@/components/site/Field";
import { useLanguage } from "@/contexts/language";
import { cn } from "@/lib/utils";
import { updateTenantFlagsAction } from "../actions/tenants";
import type { AdminTenantRow } from "../types";

interface TenantFlagsDialogProps {
  tenant: AdminTenantRow | null;
  canManageExempt: boolean;
  onClose: () => void;
  onSaved: () => void;
}

/** Update tenant suspension and house-account `billing_exempt` flags with audit reason. */
export function TenantFlagsDialog({
  tenant,
  canManageExempt,
  onClose,
  onSaved,
}: TenantFlagsDialogProps) {
  const { t } = useLanguage();
  const [isSuspended, setIsSuspended] = useState(tenant?.isSuspended ?? false);
  const [billingExempt, setBillingExempt] = useState(tenant?.billingExempt ?? false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  if (!tenant) return null;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!tenant || busy) return;
    if (reason.trim().length < 3) {
      toast.error(t("admin.error.invalidInput"));
      return;
    }

    setBusy(true);
    const res = await updateTenantFlagsAction({
      tenantId: tenant.id,
      isSuspended,
      billingExempt: canManageExempt ? billingExempt : undefined,
      reason: reason.trim(),
    });
    setBusy(false);

    if (!res.ok) {
      toast.error(t("admin.error.saveFailed"));
      return;
    }
    toast.success(t("admin.tenants.flagsUpdated"));
    onSaved();
    onClose();
  }

  return (
    <AppDialog
      open={Boolean(tenant)}
      onOpenChange={(next) => !next && !busy && onClose()}
      title={t("admin.tenants.manageFlagsTitle")}
      description={tenant.name}
      size="sm"
    >
      <form onSubmit={(e) => void handleSubmit(e)}>
        <div className={cn(dialogBody, "space-y-3")}>
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-line bg-surface/40 px-3 py-2.5 text-xs">
            <span>
              <span className="block font-semibold text-ink">{t("admin.tenants.suspended")}</span>
              <span className="text-ink-soft">{t("admin.tenants.suspendedHint")}</span>
            </span>
            <input
              type="checkbox"
              checked={isSuspended}
              onChange={(e) => setIsSuspended(e.target.checked)}
              className="size-4 rounded border-line accent-danger"
            />
          </label>

          {canManageExempt && (
            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-line bg-surface/40 px-3 py-2.5 text-xs">
              <span>
                <span className="block font-semibold text-ink">
                  {t("admin.tenants.billingExempt")}
                </span>
                <span className="text-ink-soft">{t("admin.tenants.billingExemptHint")}</span>
              </span>
              <input
                type="checkbox"
                checked={billingExempt}
                onChange={(e) => setBillingExempt(e.target.checked)}
                className="size-4 rounded border-line accent-brand"
              />
            </label>
          )}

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
