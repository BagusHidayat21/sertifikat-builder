import { Award, CheckCircle2, ShieldCheck, Wallet } from "lucide-react";
import { AppPageHeader } from "@/components/app/AppPageHeader";
import { getLanguage, getT } from "@/contexts/language/server";
import { formatNumber } from "@/lib/i18n/format";
import { certificateCapacity, formatCredits } from "../pricing";
import type {
  CreditLedgerEntry,
  PricingCatalogEntry,
  TenantWallet,
  TopupPackage,
} from "../types";
import { LedgerTable } from "./LedgerTable";
import { TopUpModal } from "./TopUpModal";
import { WelcomeBonusBanner } from "./WelcomeBonusBanner";

interface BillingContentProps {
  tenantId: string;
  slug: string;
  wallet: TenantWallet;
  pricing: PricingCatalogEntry[];
  packages: TopupPackage[];
  ledgerEntries: CreditLedgerEntry[];
  ledgerTotal: number;
  ledgerPage: number;
  activeType: string;
  isOwner: boolean;
  welcomeBonusEligible: boolean;
  taxRateBps: number;
}

/** `/org/[org]/billing`: wallet balance, certificate capacity, pricing rates, and credit ledger. */
export async function BillingContent({
  tenantId,
  slug,
  wallet,
  pricing,
  packages,
  ledgerEntries,
  ledgerTotal,
  ledgerPage,
  activeType,
  isOwner,
  welcomeBonusEligible,
  taxRateBps,
}: BillingContentProps) {
  const [t, language] = await Promise.all([getT(), getLanguage()]);
  const issuePrice =
    pricing.find((p) => p.actionCode === "issue_certificate")?.unitPriceMinor ??
    (wallet.currency === "IDR" ? 2000 : 50);
  const renewalPrice =
    pricing.find((p) => p.actionCode === "renew_retention_10y")?.unitPriceMinor ?? issuePrice;
  const capacity = certificateCapacity(wallet.balanceMinor, issuePrice);

  return (
    <div className="space-y-3.5 sm:space-y-5">
      <AppPageHeader
        title={t("app.billing.title")}
        description={t("app.billing.lead")}
        actions={
          !wallet.billingExempt && isOwner ? (
            <TopUpModal
              tenantId={tenantId}
              slug={slug}
              currency={wallet.currency}
              taxRateBps={taxRateBps}
              packages={packages}
            />
          ) : undefined
        }
      />

      {welcomeBonusEligible && (
        <WelcomeBonusBanner slug={slug} currency={wallet.currency} bonusMinor={issuePrice * 10} />
      )}

      {/* KPI cards: Balance full-width + Capacity & Rate side-by-side on mobile */}
      <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4">
        <div className="col-span-2 rounded-2xl border border-line bg-paper p-3.5 sm:col-span-1 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-ink-soft sm:text-sm">
              {t("app.billing.card.balance")}
            </span>
            <Wallet className="size-4 text-brand-strong sm:size-5" aria-hidden="true" />
          </div>
          {wallet.billingExempt ? (
            <>
              <p className="mt-1.5 text-xl font-bold text-verified sm:mt-3 sm:text-2xl">
                {t("app.billing.exemptValue")}
              </p>
              <p className="mt-0.5 flex items-center gap-1 text-xs text-verified sm:mt-1">
                <CheckCircle2 className="size-3.5 shrink-0" aria-hidden="true" />
                {t("app.billing.exemptHint")}
              </p>
            </>
          ) : (
            <p className="mt-1.5 text-xl font-bold tabular-nums text-ink sm:mt-3 sm:text-2xl">
              {formatCredits(wallet.balanceMinor, wallet.currency, language)}
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-line bg-paper p-3.5 sm:p-5">
          <div className="flex items-center justify-between gap-1.5">
            <span className="truncate text-xs font-medium text-ink-soft sm:text-sm">
              {t("app.billing.card.capacity")}
            </span>
            <Award className="size-4 shrink-0 text-brand-strong sm:size-5" aria-hidden="true" />
          </div>
          <p className="mt-1.5 text-lg font-bold tabular-nums text-ink sm:mt-3 sm:text-2xl">
            {wallet.billingExempt ? "∞" : formatNumber(capacity, language)}
          </p>
          <p className="mt-0.5 line-clamp-1 text-xs text-ink-soft sm:mt-1 sm:line-clamp-none">
            {wallet.billingExempt
              ? t("app.billing.card.capacityUnlimited")
              : t("app.billing.card.capacityHint")}
          </p>
        </div>

        <div className="rounded-2xl border border-line bg-paper p-3.5 sm:p-5">
          <div className="flex items-center justify-between gap-1.5">
            <span className="truncate text-xs font-medium text-ink-soft sm:text-sm">
              {t("app.billing.card.rate")}
            </span>
            <ShieldCheck className="size-4 shrink-0 text-verified sm:size-5" aria-hidden="true" />
          </div>
          <p className="mt-1.5 text-lg font-bold tabular-nums text-ink sm:mt-3 sm:text-2xl">
            {wallet.billingExempt
              ? formatCredits(0, wallet.currency, language)
              : formatCredits(issuePrice, wallet.currency, language)}
          </p>
          <p className="mt-0.5 line-clamp-1 text-xs text-ink-soft sm:mt-1 sm:line-clamp-none">
            {t("app.billing.card.rateHint", {
              renewal: formatCredits(renewalPrice, wallet.currency, language),
            })}
          </p>
        </div>
      </section>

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
