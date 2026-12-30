import type { BillingActionCode, CreditLedgerEntry, TopupPackage } from "@/features/billing";
import type { TopupPromoDiscountType } from "@/lib/billing/topup";
import type { CurrencyCode } from "@/lib/i18n/format";

export type PromoScope = "topup" | "issue" | "renewal" | "all";

export interface AdminRevenueByCurrency {
  currency: CurrencyCode;
  paidOrders: number;
  subtotalMinor: number;
  taxMinor: number;
  totalMinor: number;
  creditGrantedMinor: number;
  paid30dTotalMinor: number;
}

export interface AdminCreditsByCurrency {
  currency: CurrencyCode;
  totalBalanceMinor: number;
  topupMinor: number;
  welcomeBonusMinor: number;
  issuedDebitMinor: number;
  renewalDebitMinor: number;
  refundedMinor: number;
  manualAdjustmentMinor: number;
}

export interface AdminPlatformOverview {
  tenants: {
    total: number;
    active: number;
    suspended: number;
    billingExempt: number;
  };
  certificates: {
    total: number;
    issued30d: number;
    expiringSoon: number;
    gracePeriod: number;
  };
  revenueByCurrency: AdminRevenueByCurrency[];
  creditsByCurrency: AdminCreditsByCurrency[];
}

export interface AdminTopupOrderRow {
  id: string;
  tenantId: string;
  tenantName: string;
  tenantSlug: string | null;
  orderNo: string;
  invoiceNo: string | null;
  currency: CurrencyCode;
  subtotalMinor: number;
  discountMinor: number;
  taxMinor: number;
  totalMinor: number;
  creditAmountMinor: number;
  provider: string;
  status: string;
  paidAt: string | null;
  createdAt: string;
}

export interface AdminPricingRow {
  id: string;
  actionCode: BillingActionCode;
  currency: CurrencyCode;
  unitPriceMinor: number;
  effectiveFrom: string;
}

export interface AdminPlatformSettings {
  welcomeBonusCertificates: number;
  defaultTaxIdBps: number;
  maxFreeOrgsPerUser: number;
}

export interface AdminPromoCode {
  id: string;
  code: string;
  appliesTo: PromoScope;
  discountType: TopupPromoDiscountType;
  discountValue: number;
  currency: CurrencyCode | null;
  maxRedemptions: number | null;
  redeemedCount: number;
  validFrom: string;
  validUntil: string | null;
  tenantId: string | null;
  tenantName: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface AdminTenantRow {
  id: string;
  name: string;
  slug: string | null;
  status: string;
  isSuspended: boolean;
  billingExempt: boolean;
  currency: CurrencyCode;
  billingEmail: string | null;
  ownerEmail: string | null;
  ownerName: string | null;
  balanceMinor: number;
  certificateCount: number;
  paidTopupCount: number;
  paidTopupTotalMinor: number;
  createdAt: string;
}

export interface AdminTenantDetail {
  tenant: AdminTenantRow;
  orders: AdminTopupOrderRow[];
  ledger: CreditLedgerEntry[];
}

export interface AdminAuditLogRow {
  id: string;
  tenantId: string | null;
  tenantName: string | null;
  actorUserId: string | null;
  actorEmail: string | null;
  actorRole: string | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  ipAddress: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export type AdminTopupPackage = TopupPackage;
