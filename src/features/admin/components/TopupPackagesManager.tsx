"use client";

import { ArrowDown, ArrowUp, Pencil, Plus, Power } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { useViewMode, ViewModeToggle } from "@/components/app/ViewModeToggle";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { CURRENCY_OPTIONS, formatCredits, type TopupPackage } from "@/features/billing";
import { formatMoney, type CurrencyCode } from "@/lib/i18n/format";
import { cn } from "@/lib/utils";
import { reorderTopupPackagesAction, toggleTopupPackageAction } from "../actions/packages";
import { TopupPackageCardsGrid } from "./AdminDataCards";
import { TopupPackageDialog } from "./TopupPackageDialog";

interface TopupPackagesManagerProps {
  packages: TopupPackage[];
}

/** Interactive manager for `public.topup_packages` grouped by currency. */
export function TopupPackagesManager({ packages }: TopupPackagesManagerProps) {
  const { t, language } = useLanguage();
  const router = useRouter();
  const [currency, setCurrency] = useState<CurrencyCode>("IDR");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<TopupPackage | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useViewMode("admin-packages", "list");

  const visible = packages
    .filter((p) => p.currency === currency)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.priceMinor - b.priceMinor);

  async function handleMove(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= visible.length || busyId) return;
    const next = [...visible];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setBusyId(moved.id);
    const res = await reorderTopupPackagesAction({
      currency,
      packageIds: next.map((p) => p.id),
    });
    setBusyId(null);
    if (!res.ok) {
      toast.error(t("admin.error.saveFailed"));
      return;
    }
    router.refresh();
  }

  async function handleToggle(pkg: TopupPackage) {
    if (busyId) return;
    setBusyId(pkg.id);
    const res = await toggleTopupPackageAction({ id: pkg.id, isActive: !pkg.isActive });
    setBusyId(null);
    if (!res.ok) {
      toast.error(t("admin.error.saveFailed"));
      return;
    }
    toast.success(t("admin.packages.saved"));
    router.refresh();
  }

  function openCreate() {
    setEditing(null);
    setDialogOpen(true);
  }

  function openEdit(pkg: TopupPackage) {
    setEditing(pkg);
    setDialogOpen(true);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {CURRENCY_OPTIONS.map((opt) => (
            <button
              key={opt.code}
              type="button"
              onClick={() => setCurrency(opt.code)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                currency === opt.code
                  ? "border-brand bg-brand/10 text-brand-strong"
                  : "border-line bg-paper text-ink-soft hover:border-ink/30 hover:text-ink",
              )}
            >
              {opt.code}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <ViewModeToggle mode={viewMode} onChange={setViewMode} />
          <button
            type="button"
            onClick={openCreate}
            className={buttonStyles({ size: "sm", className: "h-8 gap-1.5" })}
          >
            <Plus className="size-3.5" aria-hidden="true" />
            {t("admin.packages.add")}
          </button>
        </div>
      </div>

      {viewMode === "card" ? (
        <TopupPackageCardsGrid
          packages={visible}
          busyId={busyId}
          onMove={(index, delta) => void handleMove(index, delta)}
          onEdit={openEdit}
          onToggle={(pkg) => void handleToggle(pkg)}
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-line bg-paper">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-line bg-surface/70 text-[0.6875rem] font-semibold uppercase tracking-wide text-ink-soft">
                <th className="px-4 py-2.5">{t("admin.packages.sortOrder")}</th>
                <th className="px-3 py-2.5">{t("admin.packages.name")}</th>
                <th className="px-3 py-2.5 text-right">{t("admin.packages.credits")}</th>
                <th className="px-3 py-2.5 text-right">{t("admin.packages.bonusCredits")}</th>
                <th className="px-3 py-2.5 text-right">{t("admin.packages.priceCol")}</th>
                <th className="px-3 py-2.5">{t("admin.col.status")}</th>
                <th className="px-4 py-2.5 text-right">{t("admin.col.actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {visible.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-ink-soft">
                    {t("admin.packages.empty")}
                  </td>
                </tr>
              ) : (
                visible.map((pkg, idx) => (
                  <tr key={pkg.id} className="hover:bg-surface/40">
                    <td className="whitespace-nowrap px-4 py-2.5">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0 || busyId !== null}
                          onClick={() => void handleMove(idx, -1)}
                          aria-label={t("admin.packages.moveUp")}
                          className="grid size-6 place-items-center rounded border border-line bg-paper text-ink-soft hover:text-ink disabled:opacity-40"
                        >
                          <ArrowUp className="size-3" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === visible.length - 1 || busyId !== null}
                          onClick={() => void handleMove(idx, 1)}
                          aria-label={t("admin.packages.moveDown")}
                          className="grid size-6 place-items-center rounded border border-line bg-paper text-ink-soft hover:text-ink disabled:opacity-40"
                        >
                          <ArrowDown className="size-3" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-ink">{pkg.name}</span>
                        {pkg.isFeatured && (
                          <span className="rounded bg-brand/10 px-1.5 py-0.5 text-[0.625rem] font-semibold text-brand-strong">
                            {t("app.billing.packageFeatured")}
                          </span>
                        )}
                      </div>
                      {pkg.description && (
                        <p className="mt-0.5 max-w-xs truncate text-[0.6875rem] text-ink-soft">
                          {pkg.description}
                        </p>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold tabular-nums text-ink">
                      {formatCredits(pkg.creditAmountMinor, pkg.currency, language)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums text-verified">
                      {pkg.bonusCreditMinor > 0
                        ? `+${formatCredits(pkg.bonusCreditMinor, pkg.currency, language)}`
                        : "–"}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold tabular-nums text-ink">
                      {formatMoney(pkg.priceMinor, pkg.currency, language)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <span
                        className={cn(
                          "inline-flex rounded-full px-2 py-0.5 text-[0.6875rem] font-semibold",
                          pkg.isActive
                            ? "bg-verified/10 text-verified"
                            : "bg-surface text-ink-soft",
                        )}
                      >
                        {pkg.isActive ? t("admin.status.active") : t("admin.status.inactive")}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(pkg)}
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
                          onClick={() => void handleToggle(pkg)}
                          className={buttonStyles({
                            variant: "secondary",
                            size: "sm",
                            className: "h-7 px-2 text-xs",
                          })}
                        >
                          <Power className="size-3" aria-hidden="true" />
                          {pkg.isActive ? t("admin.action.disable") : t("admin.action.enable")}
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
        <TopupPackageDialog
          key={editing?.id ?? `new-${currency}`}
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          currency={currency}
          editing={editing}
          nextSortOrder={visible.length}
          onSaved={() => router.refresh()}
        />
      )}
    </div>
  );
}
