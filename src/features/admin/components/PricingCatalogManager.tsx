"use client";

import { Check, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { buttonStyles } from "@/components/site/button-styles";
import { inputStyles } from "@/components/site/Field";
import { useLanguage } from "@/contexts/language";
import {
  CURRENCY_OPTIONS,
  formatCredits,
  type BillingActionCode,
} from "@/features/billing";
import { formatMoney, type CurrencyCode } from "@/lib/i18n/format";
import { cn } from "@/lib/utils";
import { updatePlatformSettingAction, upsertPricingAction } from "../actions/pricing";
import type { AdminPlatformSettings, AdminPricingRow } from "../types";

interface PricingCatalogManagerProps {
  pricing: AdminPricingRow[];
  settings: AdminPlatformSettings;
}

const ACTIONS: readonly BillingActionCode[] = [
  "issue_certificate",
  "renew_retention_10y",
  "esign_document",
];

function rateKey(actionCode: BillingActionCode, currency: CurrencyCode): string {
  return `${actionCode}:${currency}`;
}

/** Manages per-currency `pricing_catalog` unit rates and global `platform_settings`. */
export function PricingCatalogManager({ pricing, settings }: PricingCatalogManagerProps) {
  const { t, language } = useLanguage();
  const router = useRouter();

  const initialRates: Record<string, string> = {};
  for (const row of pricing) {
    initialRates[rateKey(row.actionCode, row.currency)] = String(row.unitPriceMinor);
  }

  const [drafts, setDrafts] = useState<Record<string, string>>(initialRates);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [welcomeQty, setWelcomeQty] = useState(String(settings.welcomeBonusCertificates));
  const [taxBps, setTaxBps] = useState(String(settings.defaultTaxIdBps));
  const [maxOrgs, setMaxOrgs] = useState(String(settings.maxFreeOrgsPerUser));
  const [savingSetting, setSavingSetting] = useState<string | null>(null);

  async function saveRate(actionCode: BillingActionCode, currency: CurrencyCode) {
    const key = rateKey(actionCode, currency);
    const parsed = Number.parseInt(drafts[key] ?? "", 10);
    if (!Number.isFinite(parsed) || parsed < 0) {
      toast.error(t("admin.error.invalidInput"));
      return;
    }
    setSavingKey(key);
    const res = await upsertPricingAction({ actionCode, currency, unitPriceMinor: parsed });
    setSavingKey(null);
    if (!res.ok) {
      toast.error(t("admin.error.saveFailed"));
      return;
    }
    toast.success(t("admin.pricing.saved"));
    router.refresh();
  }

  async function saveSetting(
    key: "welcome_bonus_certificates" | "default_tax_id_bps" | "max_free_orgs_per_user",
    raw: string,
  ) {
    const parsed = Number.parseInt(raw, 10);
    if (!Number.isFinite(parsed) || parsed < 0) {
      toast.error(t("admin.error.invalidInput"));
      return;
    }
    setSavingSetting(key);
    const res = await updatePlatformSettingAction({ key, value: parsed });
    setSavingSetting(null);
    if (!res.ok) {
      toast.error(t("admin.error.saveFailed"));
      return;
    }
    toast.success(t("admin.pricing.settingSaved"));
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <section className="overflow-hidden rounded-2xl border border-line bg-paper">
        <div className="border-b border-line px-4 py-3.5">
          <h2 className="text-sm font-semibold text-ink">{t("admin.pricing.catalogTitle")}</h2>
          <p className="mt-0.5 text-xs text-ink-soft">{t("admin.pricing.catalogLead")}</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-line bg-surface/60 font-semibold text-ink-soft">
                <th className="px-4 py-2.5">{t("admin.col.currency")}</th>
                <th className="px-3 py-2.5">{t("admin.pricing.action")}</th>
                <th className="px-3 py-2.5">{t("admin.pricing.preview")}</th>
                <th className="px-3 py-2.5">{t("admin.pricing.minorUnit")}</th>
                <th className="px-4 py-2.5 text-right">{t("admin.col.actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {CURRENCY_OPTIONS.flatMap((cur) =>
                ACTIONS.map((actionCode) => {
                  const key = rateKey(actionCode, cur.code);
                  const val = drafts[key] ?? "";
                  const num = Number.parseInt(val, 10);
                  const hasNum = Number.isFinite(num) && num >= 0;
                  return (
                    <tr key={key} className="hover:bg-surface/40">
                      <td className="whitespace-nowrap px-4 py-2 font-mono font-semibold text-ink">
                        {cur.code}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 font-mono text-ink-soft">
                        {actionCode}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 tabular-nums text-ink">
                        {hasNum
                          ? `${formatMoney(num, cur.code, language)} (${formatCredits(num, cur.code, language)})`
                          : "–"}
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={val}
                          onChange={(e) =>
                            setDrafts((prev) => ({ ...prev, [key]: e.target.value }))
                          }
                          aria-label={`${cur.code} ${actionCode}`}
                          className={cn(inputStyles, "h-8 w-28 text-xs tabular-nums")}
                        />
                      </td>
                      <td className="whitespace-nowrap px-4 py-2 text-right">
                        <button
                          type="button"
                          disabled={savingKey !== null || !hasNum}
                          onClick={() => void saveRate(actionCode, cur.code)}
                          className={buttonStyles({
                            variant: "secondary",
                            size: "sm",
                            className: "h-7 gap-1 px-2.5 text-xs",
                          })}
                        >
                          {savingKey === key ? (
                            <Loader2 className="size-3 animate-spin" aria-hidden="true" />
                          ) : (
                            <Check className="size-3" aria-hidden="true" />
                          )}
                          {t("common.save")}
                        </button>
                      </td>
                    </tr>
                  );
                }),
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-paper p-4">
        <h2 className="text-sm font-semibold text-ink">{t("admin.pricing.settingsTitle")}</h2>
        <p className="mt-0.5 text-xs text-ink-soft">{t("admin.pricing.settingsLead")}</p>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          <div className="rounded-xl border border-line bg-surface/40 p-3">
            <label className="text-xs font-semibold text-ink">
              {t("admin.pricing.welcomeBonus")}
            </label>
            <div className="mt-2 flex items-center gap-2">
              <input
                type="number"
                min="0"
                max="1000"
                value={welcomeQty}
                onChange={(e) => setWelcomeQty(e.target.value)}
                className={cn(inputStyles, "h-8 flex-1 text-xs")}
              />
              <button
                type="button"
                disabled={savingSetting !== null}
                onClick={() => void saveSetting("welcome_bonus_certificates", welcomeQty)}
                className={buttonStyles({ size: "sm", className: "h-8 px-3 text-xs" })}
              >
                {t("common.save")}
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-line bg-surface/40 p-3">
            <label className="text-xs font-semibold text-ink">
              {t("admin.pricing.defaultTaxId")}
            </label>
            <div className="mt-2 flex items-center gap-2">
              <input
                type="number"
                min="0"
                max="5000"
                value={taxBps}
                onChange={(e) => setTaxBps(e.target.value)}
                className={cn(inputStyles, "h-8 flex-1 text-xs")}
              />
              <button
                type="button"
                disabled={savingSetting !== null}
                onClick={() => void saveSetting("default_tax_id_bps", taxBps)}
                className={buttonStyles({ size: "sm", className: "h-8 px-3 text-xs" })}
              >
                {t("common.save")}
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-line bg-surface/40 p-3">
            <label className="text-xs font-semibold text-ink">
              {t("admin.pricing.maxFreeOrgs")}
            </label>
            <div className="mt-2 flex items-center gap-2">
              <input
                type="number"
                min="1"
                max="50"
                value={maxOrgs}
                onChange={(e) => setMaxOrgs(e.target.value)}
                className={cn(inputStyles, "h-8 flex-1 text-xs")}
              />
              <button
                type="button"
                disabled={savingSetting !== null}
                onClick={() => void saveSetting("max_free_orgs_per_user", maxOrgs)}
                className={buttonStyles({ size: "sm", className: "h-8 px-3 text-xs" })}
              >
                {t("common.save")}
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
