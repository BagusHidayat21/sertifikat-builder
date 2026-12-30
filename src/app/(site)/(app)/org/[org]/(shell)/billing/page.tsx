import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getT } from "@/contexts/language/server";
import { BillingContent } from "@/features/billing/components/BillingContent";
import {
  getActivePricingForCurrency,
  getActiveTopupPackages,
  getDefaultTaxIdBps,
  getTenantLedger,
  getTenantWallet,
  getWelcomeBonusState,
} from "@/features/billing/server";
import { requireOrganization, requireViewer } from "@/lib/auth/session";
import { orgHref } from "@/components/app/nav";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("app.billing.title") };
}

export default async function BillingPage({
  params,
  searchParams,
}: PageProps<"/org/[org]/billing">) {
  const { org } = await params;
  const sp = await searchParams;
  const pageRaw = Array.isArray(sp.page) ? sp.page[0] : sp.page;
  const typeRaw = Array.isArray(sp.type) ? sp.type[0] : sp.type;
  const page = Math.max(1, Number.parseInt(pageRaw ?? "1", 10) || 1);
  const activeType = typeRaw || "all";

  const [viewer, organization] = await Promise.all([
    requireViewer(orgHref(org, "billing")),
    requireOrganization(org),
  ]);

  const wallet = await getTenantWallet(organization.id);
  if (!wallet) notFound();

  const [pricing, packages, ledger, welcome, taxRateBps] = await Promise.all([
    getActivePricingForCurrency(wallet.currency),
    getActiveTopupPackages(wallet.currency),
    getTenantLedger(organization.id, { page, entryType: activeType }),
    getWelcomeBonusState(
      viewer.id,
      organization.id,
      wallet.billingExempt,
      organization.role === "owner",
      viewer.emailConfirmed,
    ),
    getDefaultTaxIdBps(),
  ]);

  return (
    <BillingContent
      tenantId={organization.id}
      slug={organization.slug}
      wallet={wallet}
      pricing={pricing}
      packages={packages}
      ledgerEntries={ledger.entries}
      ledgerTotal={ledger.total}
      ledgerPage={page}
      activeType={activeType}
      isOwner={organization.role === "owner"}
      welcomeBonusEligible={welcome.eligible}
      taxRateBps={taxRateBps}
    />
  );
}
