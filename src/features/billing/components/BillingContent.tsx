import { Award, CheckCircle2, CreditCard, Info, ShieldCheck, Wallet } from "lucide-react";
import { AppPageHeader } from "@/components/app/AppPageHeader";
import { getLanguage, getT } from "@/contexts/language/server";
import { formatMoney, formatNumber } from "@/lib/i18n/format";
import { certificateCapacity } from "../pricing";
import type { CreditLedgerEntry, PricingCatalogEntry, TenantWallet } from "../types";
import { LedgerTable } from "./LedgerTable";
import { WelcomeBonusBanner } from "./WelcomeBonusBanner";

interface BillingContentProps {
  slug: string;
  wallet: TenantWallet;
  pricing: PricingCatalogEntry[];
  ledgerEntries: CreditLedgerEntry[];
  ledgerTotal: number;
  ledgerPage: number;
  activeType: string;
  isOwner: boolean;
  welcomeBonusEligible: boolean;
}

/** `/org/[org]/billing`: wallet balance, certificate capacity, pricing rates, and credit ledger. */
export async function BillingContent({
  slug,
  wallet,
  pricing,
  ledgerEntries,
  ledgerTotal,
  ledgerPage,
  activeType,
  isOwner,
  welcomeBonusEligible,
}: BillingContentProps) {
  const [t, language] = await Promise.all([getT(), getLanguage()]);
  const issuePrice =
    pricing.find((p) => p.actionCode === "issue_certificate")?.unitPriceMinor ??
    (wallet.currency === "IDR" ? 2000 : 50);
  const renewalPrice =
    pricing.find((p) => p.actionCode === "renew_retention_10y")?.unitPriceMinor ?? issuePrice;
  const capacity = certificateCapacity(wallet.balanceMinor, issuePrice);

  return (
    <div className="space-y-5">
      <AppPageHeader title={t("app.billing.title")} description={t("app.billing.lead")} />

      {welcomeBonusEligible && (
        <WelcomeBonusBanner slug={slug} currency={wallet.currency} bonusMinor={issuePrice * 10} />
      )}

      {/* KPI cards */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        <div className="rounded-2xl border border-line bg-paper p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-ink-soft">
              {t("app.billing.card.balance")}
            </span>
            <Wallet className="size-5 text-brand-strong" aria-hidden="true" />
          </div>
          {wallet.billingExempt ? (
            <>
              <p className="mt-3 text-2xl font-bold text-verified">
                {t("app.billing.exemptValue")}
              </p>
              <p className="mt-1 flex items-center gap-1 text-xs text-verified">
                <CheckCircle2 className="size-3.5 shrink-0" aria-hidden="true" />
                {t("app.billing.exemptHint")}
              </p>
            </>
          ) : (
            <>
              <p className="mt-3 text-2xl font-bold tabular-nums text-ink">
                {formatMoney(wallet.balanceMinor, wallet.currency, language)}
              </p>
              <p className="mt-1 text-xs text-ink-soft">
                {t("app.billing.card.currency", { currency: wallet.currency })}
              </p>
            </>
          )}
        </div>

        <div className="rounded-2xl border border-line bg-paper p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-ink-soft">
              {t("app.billing.card.capacity")}
            </span>
            <Award className="size-5 text-brand-strong" aria-hidden="true" />
          </div>
          <p className="mt-3 text-2xl font-bold tabular-nums text-ink">
            {wallet.billingExempt ? "∞" : formatNumber(capacity, language)}
          </p>
          <p className="mt-1 text-xs text-ink-soft">
            {wallet.billingExempt
              ? t("app.billing.card.capacityUnlimited")
              : t("app.billing.card.capacityHint")}
          </p>
        </div>

        <div className="rounded-2xl border border-line bg-paper p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-ink-soft">{t("app.billing.card.rate")}</span>
            <ShieldCheck className="size-5 text-verified" aria-hidden="true" />
          </div>
          <p className="mt-3 text-2xl font-bold tabular-nums text-ink">
            {wallet.billingExempt
              ? formatMoney(0, wallet.currency, language)
              : formatMoney(issuePrice, wallet.currency, language)}
          </p>
          <p className="mt-1 text-xs text-ink-soft">
            {t("app.billing.card.rateHint", {
              renewal: formatMoney(renewalPrice, wallet.currency, language),
            })}
          </p>
        </div>
      </section>

      {/* Top-up readiness notice (Midtrans + Stripe in M4) */}
      {!wallet.billingExempt && (
        <section className="flex flex-col gap-3 rounded-2xl border border-line bg-paper p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-surface text-brand-strong">
              <CreditCard className="size-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-ink">{t("app.billing.topupTitle")}</h2>
              <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
                {t(
                  wallet.currency === "IDR"
                    ? "app.billing.topupLeadIdr"
                    : "app.billing.topupLeadGlobal",
                )}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-xs font-medium text-ink-soft">
            <Info className="size-3.5 shrink-0 text-brand-strong" aria-hidden="true" />
            <span>{t(isOwner ? "app.billing.topupComingM4" : "app.billing.topupOwnerOnly")}</span>
          </div>
        </section>
      )}

      <LedgerTable
        slug={slug}
        entries={ledgerEntries}
        total={ledgerTotal}
        page={ledgerPage}
        activeType={activeType}
      />
    </div>
  );
}
