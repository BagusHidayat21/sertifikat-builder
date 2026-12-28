import "server-only";

import { normalizeCurrency, type BillingActionCode, type CreditLedgerEntry, type LedgerEntryType, type TopupPackage } from "@/features/billing";
import type { TopupPromoDiscountType } from "@/lib/billing/topup";
import { relationString } from "@/lib/supabase/relation";
import { createSessionServerClient } from "@/lib/supabase/server";
import type {
  AdminAuditLogRow,
  AdminPlatformOverview,
  AdminPlatformSettings,
  AdminPricingRow,
  AdminPromoCode,
  AdminTenantDetail,
  AdminTenantRow,
  AdminTopupOrderRow,
  PromoScope,
} from "./types";

function asNumber(v: unknown, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

export async function getAdminOverview(): Promise<AdminPlatformOverview> {
  const sb = await createSessionServerClient();
  const { data, error } = await sb.rpc("admin_platform_overview");
  if (error || !data || typeof data !== "object") {
    throw new Error(`Failed to load admin overview: ${error?.message ?? "unknown"}`);
  }

  const raw = data as {
    tenants?: Record<string, unknown>;
    certificates?: Record<string, unknown>;
    revenue_by_currency?: Array<Record<string, unknown>>;
    credits_by_currency?: Array<Record<string, unknown>>;
  };

  return {
    tenants: {
      total: asNumber(raw.tenants?.total),
      active: asNumber(raw.tenants?.active),
      suspended: asNumber(raw.tenants?.suspended),
      billingExempt: asNumber(raw.tenants?.billing_exempt),
    },
    certificates: {
      total: asNumber(raw.certificates?.total),
      issued30d: asNumber(raw.certificates?.issued_30d),
      expiringSoon: asNumber(raw.certificates?.expiring_soon),
      gracePeriod: asNumber(raw.certificates?.grace_period),
    },
    revenueByCurrency: (raw.revenue_by_currency ?? []).map((r) => ({
      currency: normalizeCurrency(String(r.currency ?? "USD")),
      paidOrders: asNumber(r.paid_orders),
      subtotalMinor: asNumber(r.subtotal_minor),
      taxMinor: asNumber(r.tax_minor),
      totalMinor: asNumber(r.total_minor),
      creditGrantedMinor: asNumber(r.credit_granted_minor),
      paid30dTotalMinor: asNumber(r.paid_30d_total_minor),
    })),
    creditsByCurrency: (raw.credits_by_currency ?? []).map((c) => ({
      currency: normalizeCurrency(String(c.currency ?? "USD")),
      totalBalanceMinor: asNumber(c.total_balance_minor),
      topupMinor: asNumber(c.topup_minor),
      welcomeBonusMinor: asNumber(c.welcome_bonus_minor),
      issuedDebitMinor: asNumber(c.issued_debit_minor),
      renewalDebitMinor: asNumber(c.renewal_debit_minor),
      refundedMinor: asNumber(c.refunded_minor),
      manualAdjustmentMinor: asNumber(c.manual_adjustment_minor),
    })),
  };
}

export async function getAdminRecentOrders(limit = 15): Promise<AdminTopupOrderRow[]> {
  const sb = await createSessionServerClient();
  const { data } = await sb
    .from("topup_orders")
    .select(
      "id, tenant_id, order_no, currency, subtotal_minor, discount_minor, tax_minor, total_minor, credit_amount_minor, provider, status, paid_at, created_at, tenants(name, slug)",
    )
    .order("created_at", { ascending: false })
    .limit(limit);

  return (data ?? []).map((row) => {
    const status = String(row.status);
    const orderNo = String(row.order_no);
    return {
      id: String(row.id),
      tenantId: String(row.tenant_id),
      tenantName: relationString(row.tenants, "name") ?? "Organization",
      tenantSlug: relationString(row.tenants, "slug"),
      orderNo,
      invoiceNo: status === "paid" ? `INV-${orderNo}` : null,
      currency: normalizeCurrency(String(row.currency)),
      subtotalMinor: asNumber(row.subtotal_minor),
      discountMinor: asNumber(row.discount_minor),
      taxMinor: asNumber(row.tax_minor),
      totalMinor: asNumber(row.total_minor),
      creditAmountMinor: asNumber(row.credit_amount_minor),
      provider: String(row.provider),
      status,
      paidAt: (row.paid_at as string | null) ?? null,
      createdAt: String(row.created_at),
    };
  });
}

export async function getAdminTopupPackages(): Promise<TopupPackage[]> {
  const sb = await createSessionServerClient();
  const { data } = await sb
    .from("topup_packages")
    .select(
      "id, currency, name, description, price_minor, credit_amount_minor, bonus_credit_minor, sort_order, is_featured, is_active",
    )
    .order("currency", { ascending: true })
    .order("sort_order", { ascending: true })
    .order("price_minor", { ascending: true });

  return (data ?? []).map((row) => ({
    id: String(row.id),
    currency: normalizeCurrency(String(row.currency)),
    name: String(row.name),
    description: (row.description as string | null) ?? null,
    priceMinor: asNumber(row.price_minor),
    creditAmountMinor: asNumber(row.credit_amount_minor),
    bonusCreditMinor: asNumber(row.bonus_credit_minor),
    sortOrder: asNumber(row.sort_order),
    isFeatured: Boolean(row.is_featured),
    isActive: Boolean(row.is_active),
  }));
}

export async function getAdminPricingAndSettings(): Promise<{
  pricing: AdminPricingRow[];
  settings: AdminPlatformSettings;
}> {
  const sb = await createSessionServerClient();
  const [{ data: catalog }, { data: settingsRows }] = await Promise.all([
    sb
      .from("pricing_catalog")
      .select("id, action_code, currency, unit_price_minor, effective_from")
      .eq("is_active", true)
      .order("currency", { ascending: true })
      .order("action_code", { ascending: true }),
    sb.from("platform_settings").select("key, value"),
  ]);

  const map = new Map<string, unknown>();
  for (const row of settingsRows ?? []) {
    map.set(String(row.key), row.value);
  }

  return {
    pricing: (catalog ?? []).map((row) => ({
      id: String(row.id),
      actionCode: row.action_code as BillingActionCode,
      currency: normalizeCurrency(String(row.currency)),
      unitPriceMinor: asNumber(row.unit_price_minor),
      effectiveFrom: String(row.effective_from),
    })),
    settings: {
      welcomeBonusCertificates: asNumber(map.get("welcome_bonus_certificates"), 10),
      defaultTaxIdBps: asNumber(map.get("default_tax_id_bps"), 1100),
      maxFreeOrgsPerUser: asNumber(map.get("max_free_orgs_per_user"), 3),
    },
  };
}

export async function getAdminPromoCodes(): Promise<AdminPromoCode[]> {
  const sb = await createSessionServerClient();
  const { data } = await sb
    .from("promo_codes")
    .select(
      "id, code, applies_to, discount_type, discount_value, currency, max_redemptions, redeemed_count, valid_from, valid_until, tenant_id, is_active, created_at, tenants(name)",
    )
    .order("created_at", { ascending: false });

  return (data ?? []).map((row) => {
    return {
      id: String(row.id),
      code: String(row.code),
      appliesTo: row.applies_to as PromoScope,
      discountType: row.discount_type as TopupPromoDiscountType,
      discountValue: asNumber(row.discount_value),
      currency: row.currency ? normalizeCurrency(String(row.currency)) : null,
      maxRedemptions: row.max_redemptions === null ? null : asNumber(row.max_redemptions),
      redeemedCount: asNumber(row.redeemed_count),
      validFrom: String(row.valid_from),
      validUntil: (row.valid_until as string | null) ?? null,
      tenantId: (row.tenant_id as string | null) ?? null,
      tenantName: relationString(row.tenants, "name"),
      isActive: Boolean(row.is_active),
      createdAt: String(row.created_at),
    };
  });
}

export async function getAdminTenants(options: {
  q?: string;
  currency?: string;
  status?: string;
  page?: number;
  perPage?: number;
}): Promise<{ tenants: AdminTenantRow[]; total: number }> {
  const sb = await createSessionServerClient();
  const { data, error } = await sb.rpc("admin_list_tenants", {
    p_search: options.q ?? "",
    p_currency: options.currency ?? "all",
    p_status: options.status ?? "all",
    p_page: options.page ?? 1,
    p_page_size: options.perPage ?? 25,
  });

  if (error || !Array.isArray(data)) {
    throw new Error(`Failed to list tenants: ${error?.message ?? "unknown"}`);
  }

  const rows = data as Array<Record<string, unknown>>;
  const total = rows.length > 0 ? asNumber(rows[0].total_count) : 0;

  return {
    total,
    tenants: rows.map((row) => ({
      id: String(row.id),
      name: String(row.name),
      slug: (row.slug as string | null) ?? null,
      status: String(row.status),
      isSuspended: Boolean(row.is_suspended),
      billingExempt: Boolean(row.billing_exempt),
      currency: normalizeCurrency(String(row.billing_currency ?? "USD")),
      billingEmail: (row.billing_email as string | null) ?? null,
      ownerEmail: (row.owner_email as string | null) ?? null,
      ownerName: (row.owner_name as string | null) ?? null,
      balanceMinor: asNumber(row.balance_minor),
      certificateCount: asNumber(row.certificate_count),
      paidTopupCount: asNumber(row.paid_topup_count),
      paidTopupTotalMinor: asNumber(row.paid_topup_total_minor),
      createdAt: String(row.created_at),
    })),
  };
}

export async function getAdminTenantDetail(tenantId: string): Promise<AdminTenantDetail | null> {
  const sb = await createSessionServerClient();
  const [{ data: tenant }, { data: wallet }, { data: orders }, { data: ledgerRows }] =
    await Promise.all([
      sb
        .from("tenants")
        .select(
          "id, name, slug, status, is_suspended, billing_exempt, billing_currency, billing_email, owner_user_id, created_at",
        )
        .eq("id", tenantId)
        .maybeSingle(),
      sb
        .from("tenant_wallets")
        .select("currency, balance_minor")
        .eq("tenant_id", tenantId)
        .maybeSingle(),
      sb
        .from("topup_orders")
        .select(
          "id, tenant_id, order_no, currency, subtotal_minor, discount_minor, tax_minor, total_minor, credit_amount_minor, provider, status, paid_at, created_at",
        )
        .eq("tenant_id", tenantId)
        .order("created_at", { ascending: false })
        .limit(30),
      sb
        .from("credit_ledger")
        .select(
          "id, tenant_id, entry_type, amount_minor, balance_after_minor, currency, unit_price_minor, discount_minor, reference_type, reference_id, metadata, created_at",
        )
        .eq("tenant_id", tenantId)
        .order("created_at", { ascending: false })
        .limit(50),
    ]);

  if (!tenant) return null;

  const { data: ownerProfile } = await sb
    .from("profiles")
    .select("email, full_name")
    .eq("id", tenant.owner_user_id)
    .maybeSingle();

  const paidOrders = (orders ?? []).filter((o) => o.status === "paid");

  const mappedOrders: AdminTopupOrderRow[] = (orders ?? []).map((row) => {
    const status = String(row.status);
    const orderNo = String(row.order_no);
    return {
      id: String(row.id),
      tenantId: String(row.tenant_id),
      tenantName: String(tenant.name),
      tenantSlug: (tenant.slug as string | null) ?? null,
      orderNo,
      invoiceNo: status === "paid" ? `INV-${orderNo}` : null,
      currency: normalizeCurrency(String(row.currency)),
      subtotalMinor: asNumber(row.subtotal_minor),
      discountMinor: asNumber(row.discount_minor),
      taxMinor: asNumber(row.tax_minor),
      totalMinor: asNumber(row.total_minor),
      creditAmountMinor: asNumber(row.credit_amount_minor),
      provider: String(row.provider),
      status,
      paidAt: (row.paid_at as string | null) ?? null,
      createdAt: String(row.created_at),
    };
  });

  const ledger: CreditLedgerEntry[] = (ledgerRows ?? []).map((row) => ({
    id: String(row.id),
    tenantId: String(row.tenant_id),
    entryType: row.entry_type as LedgerEntryType,
    amountMinor: asNumber(row.amount_minor),
    balanceAfterMinor: asNumber(row.balance_after_minor),
    currency: normalizeCurrency(String(row.currency)),
    unitPriceMinor: row.unit_price_minor === null ? null : asNumber(row.unit_price_minor),
    discountMinor: asNumber(row.discount_minor),
    referenceType: (row.reference_type as string | null) ?? null,
    referenceId: (row.reference_id as string | null) ?? null,
    metadata:
      row.metadata && typeof row.metadata === "object"
        ? (row.metadata as Record<string, unknown>)
        : {},
    createdAt: String(row.created_at),
  }));

  return {
    tenant: {
      id: String(tenant.id),
      name: String(tenant.name),
      slug: (tenant.slug as string | null) ?? null,
      status: String(tenant.status),
      isSuspended: Boolean(tenant.is_suspended),
      billingExempt: Boolean(tenant.billing_exempt),
      currency: normalizeCurrency(
        (wallet?.currency as string | undefined) ?? (tenant.billing_currency as string | undefined),
      ),
      billingEmail: (tenant.billing_email as string | null) ?? null,
      ownerEmail: (ownerProfile?.email as string | null) ?? null,
      ownerName: (ownerProfile?.full_name as string | null) ?? null,
      balanceMinor: asNumber(wallet?.balance_minor),
      certificateCount: 0,
      paidTopupCount: paidOrders.length,
      paidTopupTotalMinor: paidOrders.reduce((acc, o) => acc + asNumber(o.total_minor), 0),
      createdAt: String(tenant.created_at),
    },
    orders: mappedOrders,
    ledger,
  };
}

export async function getAdminAuditLogs(options: {
  action?: string;
  resourceType?: string;
  page?: number;
  perPage?: number;
}): Promise<{ logs: AdminAuditLogRow[]; total: number }> {
  const sb = await createSessionServerClient();
  const page = Math.max(1, options.page ?? 1);
  const perPage = Math.min(100, Math.max(1, options.perPage ?? 25));
  const from = (page - 1) * perPage;

  let query = sb
    .from("audit_logs")
    .select(
      "id, tenant_id, actor_user_id, actor_role, action, resource_type, resource_id, ip_address, metadata, created_at, tenants(name)",
      { count: "exact" },
    )
    .order("created_at", { ascending: false })
    .range(from, from + perPage - 1);

  if (options.action && options.action.trim()) {
    query = query.ilike("action", `%${options.action.trim()}%`);
  }
  if (options.resourceType && options.resourceType !== "all") {
    query = query.eq("resource_type", options.resourceType);
  }

  const { data, count } = await query;
  const rows = data ?? [];
  const actorIds = Array.from(
    new Set(rows.map((r) => r.actor_user_id).filter((v): v is string => typeof v === "string")),
  );

  const actorMap = new Map<string, string>();
  if (actorIds.length > 0) {
    const { data: profiles } = await sb
      .from("profiles")
      .select("id, email")
      .in("id", actorIds);
    for (const p of profiles ?? []) {
      actorMap.set(String(p.id), String(p.email));
    }
  }

  return {
    total: count ?? rows.length,
    logs: rows.map((row) => {
      const actorId = (row.actor_user_id as string | null) ?? null;
      return {
        id: String(row.id),
        tenantId: (row.tenant_id as string | null) ?? null,
        tenantName: relationString(row.tenants, "name"),
        actorUserId: actorId,
        actorEmail: actorId ? (actorMap.get(actorId) ?? null) : null,
        actorRole: (row.actor_role as string | null) ?? null,
        action: String(row.action),
        resourceType: String(row.resource_type),
        resourceId: (row.resource_id as string | null) ?? null,
        ipAddress: (row.ip_address as string | null) ?? null,
        metadata:
          row.metadata && typeof row.metadata === "object"
            ? (row.metadata as Record<string, unknown>)
            : {},
        createdAt: String(row.created_at),
      };
    }),
  };
}
