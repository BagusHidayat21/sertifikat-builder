"use client";

import { Pencil, Plus, Power } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { useViewMode, ViewModeToggle } from "@/components/app/ViewModeToggle";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { formatCredits } from "@/features/billing";
import { formatDateTime, formatMoney } from "@/lib/i18n/format";
import { cn } from "@/lib/utils";
import { togglePromoCodeAction } from "../actions/promos";
import type { AdminPromoCode } from "../types";
import { PromoCodeCardsGrid } from "./AdminDataCards";
import { PromoCodeDialog } from "./PromoCodeDialog";

interface PromoCodesManagerProps {
  promos: AdminPromoCode[];
  timeZone: string;
}

/** Promo code table + add/edit/toggle controls in `/admin/promos`. */
export function PromoCodesManager({ promos, timeZone }: PromoCodesManagerProps) {
  const { t, language } = useLanguage();
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AdminPromoCode | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useViewMode("admin-promos", "list");

  function formatBenefit(promo: AdminPromoCode): string {
    if (promo.discountType === "percent") return `-${promo.discountValue}%`;
    if (promo.discountType === "bonus_percent") return `+${promo.discountValue}% kredit`;
    if (promo.discountType === "fixed_minor" && promo.currency) {
      return `-${formatMoney(promo.discountValue, promo.currency, language)}`;
    }
    if (promo.discountType === "bonus_fixed_minor" && promo.currency) {
      return `+${formatCredits(promo.discountValue, promo.currency, language)}`;
    }
    return String(promo.discountValue);
  }

  async function handleToggle(promo: AdminPromoCode) {
    if (busyId) return;
    setBusyId(promo.id);
    const res = await togglePromoCodeAction({ id: promo.id, isActive: !promo.isActive });
    setBusyId(null);
    if (!res.ok) {
      toast.error(t("admin.error.saveFailed"));
      return;
    }
    toast.success(t("admin.promos.saved"));
    router.refresh();
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <ViewModeToggle mode={viewMode} onChange={setViewMode} />
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setDialogOpen(true);
          }}
          className={buttonStyles({ size: "sm", className: "h-8 gap-1.5" })}
        >
          <Plus className="size-3.5" aria-hidden="true" />
          {t("admin.promos.add")}
        </button>
      </div>

      {viewMode === "card" ? (
        <PromoCodeCardsGrid
          promos={promos}
          timeZone={timeZone}
          busyId={busyId}
          formatBenefit={formatBenefit}
          onEdit={(promo) => {
            setEditing(promo);
            setDialogOpen(true);
          }}
          onToggle={(promo) => void handleToggle(promo)}
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-line bg-paper">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-line bg-surface/70 text-[0.6875rem] font-semibold uppercase tracking-wide text-ink-soft">
                <th className="px-4 py-2.5">{t("admin.promos.code")}</th>
                <th className="px-3 py-2.5">{t("admin.promos.scope")}</th>
                <th className="px-3 py-2.5">{t("admin.promos.benefit")}</th>
                <th className="px-3 py-2.5">{t("admin.promos.usage")}</th>
                <th className="px-3 py-2.5">{t("admin.promos.validUntil")}</th>
                <th className="px-3 py-2.5">{t("admin.col.status")}</th>
                <th className="px-4 py-2.5 text-right">{t("admin.col.actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {promos.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-ink-soft">
                    {t("admin.promos.empty")}
                  </td>
                </tr>
              ) : (
                promos.map((promo) => (
                  <tr key={promo.id} className="hover:bg-surface/40">
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono font-bold text-ink">
                      {promo.code}
                      {promo.tenantName && (
                        <span className="ml-1.5 font-sans text-[0.6875rem] font-normal text-ink-soft">
                          ({promo.tenantName})
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 font-mono text-ink-soft">
                      {promo.appliesTo}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 font-semibold text-verified">
                      {formatBenefit(promo)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 tabular-nums text-ink-soft">
                      {promo.redeemedCount} / {promo.maxRedemptions ?? "∞"}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-ink-soft">
                      {promo.validUntil
                        ? formatDateTime(promo.validUntil, { language, timeZone })
                        : "–"}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <span
                        className={cn(
                          "inline-flex rounded-full px-2 py-0.5 text-[0.6875rem] font-semibold",
                          promo.isActive
                            ? "bg-verified/10 text-verified"
                            : "bg-surface text-ink-soft",
                        )}
                      >
                        {promo.isActive ? t("admin.status.active") : t("admin.status.inactive")}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(promo);
                            setDialogOpen(true);
                          }}
                          className={buttonStyles({
                            variant: "secondary",
                            size: "sm",
                            className: "h-7 px-2 text-xs",
                          })}
                        >
                          <Pencil className="size-3" aria-hidden="true" />
                          {t("common.edit")}
                        </button>
                        <button
                          type="button"
                          disabled={busyId !== null}
                          onClick={() => void handleToggle(promo)}
                          className={buttonStyles({
                            variant: "secondary",
                            size: "sm",
                            className: "h-7 px-2 text-xs",
                          })}
                        >
                          <Power className="size-3" aria-hidden="true" />
                          {promo.isActive ? t("admin.action.disable") : t("admin.action.enable")}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        </div>
      )}

      {dialogOpen && (
        <PromoCodeDialog
          key={editing?.id ?? "new-promo"}
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          editing={editing}
          onSaved={() => router.refresh()}
        />
      )}
    </div>
  );
}
