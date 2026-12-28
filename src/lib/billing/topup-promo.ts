import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { CurrencyCode } from "@/lib/i18n/format";
import { computePromoBenefit, type TopupPromoDiscountType } from "./topup";

export type TopupPromoResult =
  | {
      valid: true;
      promoId: string;
      code: string;
      discountType: TopupPromoDiscountType;
      discountMinor: number;
      bonusCreditMinor: number;
    }
  | {
      valid: false;
      error: "invalid" | "not_applicable" | "expired" | "exhausted" | "currency_mismatch";
    };

/** Validates and computes a top-up promo code discount using the service-role client. */
export async function resolveTopupPromo(
  admin: SupabaseClient,
  input: {
    tenantId: string;
    currency: CurrencyCode;
    subtotalMinor: number;
    promoCode: string;
  },
): Promise<TopupPromoResult> {
  const code = input.promoCode.trim().toUpperCase();
  if (!code) return { valid: false, error: "invalid" };

  const { data: promo } = await admin
    .from("promo_codes")
    .select(
      "id, code, applies_to, discount_type, discount_value, currency, max_redemptions, redeemed_count, valid_from, valid_until, tenant_id, is_active",
    )
    .ilike("code", code)
    .maybeSingle();

  if (!promo || !promo.is_active) return { valid: false, error: "invalid" };
  if (promo.applies_to !== "topup" && promo.applies_to !== "all") {
    return { valid: false, error: "not_applicable" };
  }
  if (promo.tenant_id && promo.tenant_id !== input.tenantId) {
    return { valid: false, error: "invalid" };
  }

  const now = Date.now();
  if (promo.valid_from && now < new Date(String(promo.valid_from)).getTime()) {
    return { valid: false, error: "expired" };
  }
  if (promo.valid_until && now > new Date(String(promo.valid_until)).getTime()) {
    return { valid: false, error: "expired" };
  }
  if (
    promo.max_redemptions !== null &&
    Number(promo.redeemed_count ?? 0) >= Number(promo.max_redemptions)
  ) {
    return { valid: false, error: "exhausted" };
  }
  if (
    (promo.discount_type === "fixed_minor" || promo.discount_type === "bonus_fixed_minor") &&
    promo.currency !== input.currency
  ) {
    return { valid: false, error: "currency_mismatch" };
  }

  const discountType = promo.discount_type as TopupPromoDiscountType;
  const { discountMinor, bonusCreditMinor } = computePromoBenefit(
    input.subtotalMinor,
    discountType,
    Number(promo.discount_value ?? 0),
  );

  return {
    valid: true,
    promoId: String(promo.id),
    code: String(promo.code).toUpperCase(),
    discountType,
    discountMinor,
    bonusCreditMinor,
  };
}
