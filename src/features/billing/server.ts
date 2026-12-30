import "server-only";

import { createSessionServerClient } from "@/lib/supabase/server";
import { normalizeCurrency } from "./pricing";
import type {
  BillingActionCode,
  CreditLedgerEntry,
  LedgerEntryType,
  PricingCatalogEntry,
  TenantWallet,
  TopupPackage,
} from "./types";

export const LEDGER_PAGE_SIZE = 20;

export interface TenantLedgerPage {
  entries: CreditLedgerEntry[];
  total: number;
}

export async function getTenantWallet(tenantId: string): Promise<TenantWallet | null> {
  const sb = await createSessionServerClient();
  const [{ data: tenant }, { data: wallet }] = await Promise.all([
    sb
      .from("tenants")
      .select("id, billing_currency, billing_exempt")
      .eq("id", tenantId)
      .maybeSingle(),
    sb
      .from("tenant_wallets")
      .select(
        "tenant_id, currency, balance_minor, reserved_minor, low_balance_threshold_minor, currency_locked_at, updated_at",
      )
      .eq("tenant_id", tenantId)
      .maybeSingle(),
  ]);

  if (!tenant) return null;
  const currency = normalizeCurrency(
    (wallet?.currency as string | undefined) ?? (tenant.billing_currency as string | undefined),
  );
  return {
    tenantId,
    currency,
    balanceMinor: Number(wallet?.balance_minor ?? 0),
    reservedMinor: Number(wallet?.reserved_minor ?? 0),
    lowBalanceThresholdMinor:
      wallet?.low_balance_threshold_minor === null ||
      wallet?.low_balance_threshold_minor === undefined
        ? null
        : Number(wallet.low_balance_threshold_minor),
    currencyLockedAt: (wallet?.currency_locked_at as string | null | undefined) ?? null,
    billingExempt: Boolean(tenant.billing_exempt),
    updatedAt: (wallet?.updated_at as string | undefined) ?? new Date().toISOString(),
  };
}

export async function getActivePricingForCurrency(
  currency: string,
): Promise<PricingCatalogEntry[]> {
  const sb = await createSessionServerClient();
  const normalized = normalizeCurrency(currency);
  const { data } = await sb
    .from("pricing_catalog")
    .select("action_code, currency, unit_price_minor")
    .eq("currency", normalized)
    .eq("is_active", true);

  return (data ?? []).map((row) => ({
    actionCode: row.action_code as BillingActionCode,
    currency: normalizeCurrency(row.currency as string),
    unitPriceMinor: Number(row.unit_price_minor ?? 0),
  }));
}

export async function getTenantLedger(
  tenantId: string,
  options: { page?: number; entryType?: string } = {},
): Promise<TenantLedgerPage> {
  const sb = await createSessionServerClient();
  const page = Math.max(1, options.page ?? 1);
  const from = (page - 1) * LEDGER_PAGE_SIZE;

  let query = sb
    .from("credit_ledger")
    .select(
      "id, tenant_id, entry_type, amount_minor, balance_after_minor, currency, unit_price_minor, discount_minor, reference_type, reference_id, metadata, created_at",
      { count: "exact" },
    )
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false })
    .range(from, from + LEDGER_PAGE_SIZE - 1);

  if (options.entryType && options.entryType !== "all") {
    query = query.eq("entry_type", options.entryType);
  }

  const { data, count } = await query;
  const entries: CreditLedgerEntry[] = (data ?? []).map((row) => ({
    id: String(row.id),
    tenantId: String(row.tenant_id),
    entryType: row.entry_type as LedgerEntryType,
    amountMinor: Number(row.amount_minor ?? 0),
    balanceAfterMinor: Number(row.balance_after_minor ?? 0),
    currency: normalizeCurrency(row.currency as string),
    unitPriceMinor:
      row.unit_price_minor === null || row.unit_price_minor === undefined
        ? null
        : Number(row.unit_price_minor),
    discountMinor: Number(row.discount_minor ?? 0),
    referenceType: (row.reference_type as string | null) ?? null,
    referenceId: (row.reference_id as string | null) ?? null,
    metadata:
      row.metadata && typeof row.metadata === "object"
        ? (row.metadata as Record<string, unknown>)
        : {},
    createdAt: String(row.created_at),
  }));

  return { entries, total: count ?? entries.length };
}

export async function getWelcomeBonusState(
  userId: string,
  tenantId: string,
  billingExempt: boolean,
  isOwner: boolean,
  emailConfirmed: boolean,
): Promise<{ eligible: boolean; alreadyClaimed: boolean; emailUnconfirmed: boolean }> {
  if (!isOwner || billingExempt) {
    return { eligible: false, alreadyClaimed: false, emailUnconfirmed: false };
  }
  const sb = await createSessionServerClient();
  const { data: profile } = await sb
    .from("profiles")
    .select("welcome_bonus_claimed_at")
    .eq("id", userId)
    .maybeSingle();

  const alreadyClaimed = Boolean(profile?.welcome_bonus_claimed_at);
  if (alreadyClaimed) {
    return { eligible: false, alreadyClaimed: true, emailUnconfirmed: false };
  }
  if (!emailConfirmed) {
    return { eligible: false, alreadyClaimed: false, emailUnconfirmed: true };
  }
  // Also skip if tenant already received a backfill welcome_bonus entry.
  const { count } = await sb
    .from("credit_ledger")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .eq("entry_type", "welcome_bonus");

  if ((count ?? 0) > 0) {
    return { eligible: false, alreadyClaimed: true, emailUnconfirmed: false };
  }
  return { eligible: true, alreadyClaimed: false, emailUnconfirmed: false };
}

export async function getDefaultTaxIdBps(): Promise<number> {
  const sb = await createSessionServerClient();
  const { data } = await sb
    .from("platform_settings")
    .select("value")
    .eq("key", "default_tax_id_bps")
    .maybeSingle();
  const parsed = Number(data?.value ?? 1100);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 1100;
}

export async function getActiveTopupPackages(currency: string): Promise<TopupPackage[]> {
  const sb = await createSessionServerClient();
  const normalized = normalizeCurrency(currency);
  const { data } = await sb
    .from("topup_packages")
    .select(
      "id, currency, name, description, price_minor, credit_amount_minor, bonus_credit_minor, sort_order, is_featured, is_active",
    )
    .eq("currency", normalized)
    .eq("is_active", true)
    .order("sort_order", { ascending: true })
    .order("price_minor", { ascending: true });

  return (data ?? []).map((row) => ({
    id: String(row.id),
    currency: normalizeCurrency(String(row.currency)),
    name: String(row.name),
    description: (row.description as string | null) ?? null,
    priceMinor: Number(row.price_minor ?? 0),
    creditAmountMinor: Number(row.credit_amount_minor ?? 0),
    bonusCreditMinor: Number(row.bonus_credit_minor ?? 0),
    sortOrder: Number(row.sort_order ?? 0),
    isFeatured: Boolean(row.is_featured),
    isActive: Boolean(row.is_active),
  }));
}
