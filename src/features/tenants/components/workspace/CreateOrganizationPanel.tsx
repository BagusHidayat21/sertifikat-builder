import { Building2, Coins, Gift, ShieldCheck } from "lucide-react";
import { AppPageHeader } from "@/components/app/AppPageHeader";
import { getT } from "@/contexts/language/server";
import { CreateOrganizationForm } from "./CreateOrganizationForm";

interface CreateOrganizationPanelProps {
  first?: boolean;
  ownedCount?: number;
  unlimited?: boolean;
  showBackLink?: boolean;
}

/**
 * Full-width, left-aligned organization creation layout matching SettingsContent:
 * sectioned form card on the left + summary facts panel on the right.
 */
export async function CreateOrganizationPanel({
  first = false,
  ownedCount = 0,
  unlimited = false,
  showBackLink = false,
}: CreateOrganizationPanelProps) {
  const t = await getT();
  const facts = [
    {
      icon: Gift,
      label: t("app.org.summaryBonusLabel"),
      value: t("app.org.summaryBonusValue"),
    },
    {
      icon: ShieldCheck,
      label: t("app.org.summaryRoleLabel"),
      value: t("app.org.summaryRoleValue"),
    },
    {
      icon: Coins,
      label: t("app.org.summaryPricingLabel"),
      value: t("app.org.summaryPricingValue"),
    },
    {
      icon: Building2,
      label: t("app.org.summaryQuotaLabel"),
      value: unlimited
        ? t("app.org.summaryQuotaUnlimited")
        : t("app.org.summaryQuotaValue", { count: ownedCount, max: 3 }),
    },
  ];

  return (
    <>
      <AppPageHeader
        title={t(first ? "app.org.firstTitle" : "app.org.createTitle")}
        description={t("app.org.createLead")}
      />

      <div className="grid w-full grid-cols-1 items-start gap-4 sm:gap-5 lg:grid-cols-[minmax(0,1fr)_17rem] xl:grid-cols-[minmax(0,1fr)_20rem]">
        <section
          aria-labelledby="org-create-form"
          className="min-w-0 overflow-hidden rounded-2xl border border-line bg-paper"
        >
          <div className="border-b border-line px-4 py-3.5 sm:px-5">
            <h2 id="org-create-form" className="text-[0.9375rem] font-semibold text-ink">
              {t("app.org.formTitle")}
            </h2>
            <p className="mt-0.5 text-sm text-ink-soft">{t("app.org.formLead")}</p>
          </div>
          <CreateOrganizationForm showBackLink={showBackLink} />
        </section>

        <aside
          aria-labelledby="org-create-summary"
          className="min-w-0 overflow-hidden rounded-2xl border border-line bg-paper"
        >
          <div className="border-b border-line px-4 py-3.5">
            <h2 id="org-create-summary" className="text-[0.9375rem] font-semibold text-ink">
              {t("app.org.summaryTitle")}
            </h2>
          </div>
          <dl className="divide-y divide-line text-sm">
            {facts.map(({ icon: Icon, label, value }) => (
              <div key={label} className="min-w-0 px-4 py-3">
                <dt className="flex items-center gap-2 text-xs font-medium text-ink-soft">
                  <Icon className="size-3.5 shrink-0 text-brand-strong" aria-hidden="true" />
                  <span className="truncate">{label}</span>
                </dt>
                <dd className="mt-1 text-[0.875rem] font-semibold text-ink">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="border-t border-line bg-surface/40 px-4 py-3 text-xs leading-relaxed text-ink-soft">
            {t("app.org.summaryNote")}
          </p>
        </aside>
      </div>
    </>
  );
}
