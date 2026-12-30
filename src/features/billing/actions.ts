"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { organizationForAction } from "@/lib/auth/session";
import { createSessionServerClient } from "@/lib/supabase/server";
import { normalizeCurrency } from "./pricing";
import type { IssueQuote, PromoErrorCode } from "./types";

const quoteSchema = z.object({
  count: z.number().int().min(1).max(5000),
  promoCode: z.string().trim().max(64).optional(),
});

export type CheckQuoteResult =
  { ok: true; quote: IssueQuote } | { ok: false; error: "forbidden" | "invalid" | "failed" };

/** Pre-flight credit & promo quote for the Issue Wizard (read-only RPC). */
export async function checkIssueQuoteAction(
  slug: string,
  input: { count: number; promoCode?: string },
): Promise<CheckQuoteResult> {
  const organization = await organizationForAction(slug, ["owner", "manager", "staff"]);
  if (!organization) return { ok: false, error: "forbidden" };

  const parsed = quoteSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };

  const sb = await createSessionServerClient();
  const { data, error } = await sb.rpc("check_issue_quote", {
    p_tenant_id: organization.id,
    p_count: parsed.data.count,
    p_promo_code: parsed.data.promoCode || null,
  });

  if (error || !Array.isArray(data) || data.length === 0) {
    console.error("[billing] check_issue_quote failed:", error?.message);
    return { ok: false, error: "failed" };
  }

  const row = data[0] as Record<string, unknown>;
  return {
    ok: true,
    quote: {
      currency: normalizeCurrency(String(row.currency ?? "USD")),
      billingExempt: Boolean(row.billing_exempt),
      unitPriceMinor: Number(row.unit_price_minor ?? 0),
      discountPerUnit: Number(row.discount_per_unit ?? 0),
      finalUnitPriceMinor: Number(row.final_unit_price_minor ?? 0),
      totalCostMinor: Number(row.total_cost_minor ?? 0),
      balanceMinor: Number(row.balance_minor ?? 0),
      sufficient: Boolean(row.sufficient),
      shortfallMinor: Number(row.shortfall_minor ?? 0),
      promoValid: Boolean(row.promo_valid),
      promoError: (row.promo_error as PromoErrorCode | null) ?? null,
      canClaimWelcome: Boolean(row.can_claim_welcome),
    },
  };
}

export type ClaimWelcomeBonusResult =
  | { ok: true; creditedMinor: number; balanceAfterMinor: number; currency: string }
  | {
      ok: false;
      error: "forbidden" | "already_claimed" | "email_unconfirmed" | "billing_exempt" | "failed";
    };

/** Claims the one-time 10-certificate onboarding credit for an organization owned by the viewer. */
export async function claimWelcomeBonusAction(slug: string): Promise<ClaimWelcomeBonusResult> {
  const organization = await organizationForAction(slug, ["owner"]);
  if (!organization) return { ok: false, error: "forbidden" };

  const sb = await createSessionServerClient();
  const { data, error } = await sb.rpc("grant_welcome_bonus", {
    p_tenant_id: organization.id,
  });

  if (error) {
    const msg = error.message ?? "";
    if (msg.includes("WELCOME_BONUS_ALREADY_CLAIMED")) {
      return { ok: false, error: "already_claimed" };
    }
    if (msg.includes("EMAIL_NOT_CONFIRMED")) {
      return { ok: false, error: "email_unconfirmed" };
    }
    if (msg.includes("TENANT_BILLING_EXEMPT")) {
      return { ok: false, error: "billing_exempt" };
    }
    console.error("[billing] grant_welcome_bonus failed:", msg);
    return { ok: false, error: "failed" };
  }

  const row = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | undefined;
  refresh();
  return {
    ok: true,
    creditedMinor: Number(row?.credited_minor ?? 0),
    balanceAfterMinor: Number(row?.balance_after_minor ?? 0),
    currency: normalizeCurrency(String(row?.currency ?? "USD")),
  };
}
