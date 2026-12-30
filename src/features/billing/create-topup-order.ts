import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { writeAuditLog } from "@/lib/audit/server";
import {
  createMidtransCheckout,
  createMidtransCoreCharge,
  isMidtransConfigured,
} from "@/lib/billing/gateways/midtrans";
import { createPayPalCheckout, isPayPalConfigured } from "@/lib/billing/gateways/paypal";
import {
  computeTopupBreakdown,
  gatewayForCurrency,
  generateTopupOrderNo,
  MAX_TOPUP_MINOR,
  MIDTRANS_PAYMENT_METHODS,
  MIN_TOPUP_MINOR,
  type MidtransPaymentMethod,
} from "@/lib/billing/topup";
import { resolveTopupPromo } from "@/lib/billing/topup-promo";
import { normalizeCurrency } from "@/features/billing";
import { getSiteUrl } from "@/lib/utils/site-url";

export interface CreateTopupOrderInput {
  tenantId: string;
  subtotalMinor: number;
  packageId?: string;
  promoCode?: string;
  paymentMethod?: MidtransPaymentMethod;
  vaBank?: "bca" | "bni" | "bri" | "mandiri" | "permata" | "cimb";
  ewalletChannel?: "gopay" | "shopeepay";
  actorUserId: string;
  actorEmail?: string | null;
  actorRole: string;
  reqMeta: { ipAddress: string | null; userAgent: string | null };
}

export type CreateTopupOrderResult =
  | { ok: true; body: Record<string, unknown> }
  | { ok: false; status: number; error: string };

/**
 * Validates tenant eligibility, resolves package/promo pricing, creates the pending
 * `topup_orders` row, initializes Midtrans/PayPal checkout, and records the audit log.
 */
export async function createTopupOrder(
  admin: SupabaseClient,
  input: CreateTopupOrderInput,
): Promise<CreateTopupOrderResult> {
  const {
    tenantId,
    subtotalMinor,
    packageId,
    promoCode,
    paymentMethod,
    vaBank,
    ewalletChannel,
    actorUserId,
    actorEmail,
    actorRole,
    reqMeta,
  } = input;
  const midtransMethod: MidtransPaymentMethod = paymentMethod ?? "qris";

  const [{ data: tenant }, { data: wallet }, { data: taxSetting }] = await Promise.all([
    admin
      .from("tenants")
      .select("id, slug, name, status, is_suspended, billing_currency, billing_exempt, billing_email")
      .eq("id", tenantId)
      .maybeSingle(),
    admin.from("tenant_wallets").select("currency").eq("tenant_id", tenantId).maybeSingle(),
    admin.from("platform_settings").select("value").eq("key", "default_tax_id_bps").maybeSingle(),
  ]);

  if (!tenant || tenant.status !== "active" || tenant.is_suspended) {
    return { ok: false, status: 403, error: "Organization is inactive or suspended" };
  }
  if (tenant.billing_exempt) {
    return { ok: false, status: 400, error: "Internal organization does not require top-up" };
  }

  const currency = normalizeCurrency(
    (wallet?.currency as string | undefined) ?? (tenant.billing_currency as string | undefined),
  );

  let effectiveSubtotalMinor = subtotalMinor;
  let effectiveBaseCreditMinor = subtotalMinor;
  let packageBonusMinor = 0;
  let resolvedPackageId: string | null = null;

  if (packageId) {
    const { data: pkg } = await admin
      .from("topup_packages")
      .select("id, currency, price_minor, credit_amount_minor, bonus_credit_minor, is_active")
      .eq("id", packageId)
      .maybeSingle();

    if (!pkg || !pkg.is_active || normalizeCurrency(String(pkg.currency)) !== currency) {
      return { ok: false, status: 400, error: "Selected top-up package is unavailable" };
    }
    effectiveSubtotalMinor = Number(pkg.price_minor);
    effectiveBaseCreditMinor = Number(pkg.credit_amount_minor);
    packageBonusMinor = Number(pkg.bonus_credit_minor ?? 0);
    resolvedPackageId = String(pkg.id);
  } else {
    const minMinor = MIN_TOPUP_MINOR[currency];
    const maxMinor = MAX_TOPUP_MINOR[currency];
    if (effectiveSubtotalMinor < minMinor || effectiveSubtotalMinor > maxMinor) {
      return { ok: false, status: 400, error: "Top-up amount is out of range" };
    }
  }

  const provider = gatewayForCurrency(currency);
  if (provider === "midtrans" && !isMidtransConfigured()) {
    return { ok: false, status: 503, error: "Midtrans gateway is not configured yet" };
  }
  if (provider === "paypal" && !isPayPalConfigured()) {
    return { ok: false, status: 503, error: "PayPal gateway is not configured yet" };
  }

  let discountMinor = 0;
  let promoBonusCreditMinor = 0;
  let promoCodeId: string | null = null;
  if (promoCode && promoCode.trim().length > 0) {
    const promo = await resolveTopupPromo(admin, {
      tenantId,
      currency,
      subtotalMinor: effectiveSubtotalMinor,
      promoCode,
    });
    if (!promo.valid) {
      return { ok: false, status: 400, error: "Invalid promo code" };
    }
    discountMinor = promo.discountMinor;
    promoBonusCreditMinor = promo.bonusCreditMinor;
    promoCodeId = promo.promoId;
  }

  const defaultIdBps = Number(taxSetting?.value ?? 1100);
  const taxRateBps = currency === "IDR" && Number.isFinite(defaultIdBps) ? defaultIdBps : 0;
  const breakdown = computeTopupBreakdown(
    currency,
    effectiveSubtotalMinor,
    taxRateBps,
    discountMinor,
    midtransMethod,
    packageBonusMinor + promoBonusCreditMinor,
    effectiveBaseCreditMinor,
  );
  const orderNo = generateTopupOrderNo();

  const { data: order, error: insertError } = await admin
    .from("topup_orders")
    .insert({
      tenant_id: tenantId,
      order_no: orderNo,
      currency,
      subtotal_minor: breakdown.subtotalMinor,
      discount_minor: breakdown.discountMinor,
      tax_rate_bps: breakdown.taxRateBps,
      tax_label: breakdown.taxLabel,
      tax_jurisdiction: currency === "IDR" ? "ID" : null,
      tax_minor: breakdown.taxMinor,
      total_minor: breakdown.totalMinor,
      credit_amount_minor: breakdown.creditAmountMinor,
      package_id: resolvedPackageId,
      package_bonus_minor: packageBonusMinor,
      promo_code_id: promoCodeId,
      provider,
      status: "pending",
      created_by: actorUserId,
    })
    .select("id")
    .single();

  if (insertError || !order) {
    console.error("[billing/topup] order insert failed:", insertError?.message);
    return { ok: false, status: 500, error: "Failed to create top-up order" };
  }

  const billingUrl = `${getSiteUrl()}/org/${encodeURIComponent(tenant.slug)}/billing`;
  const checkoutInput = {
    orderNo,
    currency,
    subtotalMinor: breakdown.subtotalMinor,
    creditAmountMinor: breakdown.creditAmountMinor,
    taxMinor: breakdown.taxMinor,
    gatewayFeeMinor: breakdown.gatewayFeeMinor,
    totalMinor: breakdown.totalMinor,
    taxLabel: breakdown.taxLabel,
    customerEmail: tenant.billing_email || actorEmail || "billing@certivo.cloud",
    customerName: tenant.name || actorEmail || "Certivo Customer",
    description: `Certivo Credits (${orderNo})`,
    returnUrl:
      provider === "paypal"
        ? `${billingUrl}?topup=paypal_return&order=${encodeURIComponent(orderNo)}`
        : `${billingUrl}?topup=success&order=${encodeURIComponent(orderNo)}`,
    cancelUrl: `${billingUrl}?topup=cancelled&order=${encodeURIComponent(orderNo)}`,
    ...(provider === "midtrans"
      ? { enabledPayments: MIDTRANS_PAYMENT_METHODS[midtransMethod].enabledPayments }
      : {}),
  };

  const isCoreMode = provider === "midtrans" && midtransMethod !== "card";
  let sessionId: string;
  let responseBody: Record<string, unknown>;

  try {
    if (isCoreMode) {
      const coreResult = await createMidtransCoreCharge({
        ...checkoutInput,
        method: midtransMethod,
        vaBank,
        ewalletChannel,
      });
      sessionId = coreResult.sessionId;
      responseBody = {
        ok: true,
        mode: "core",
        orderNo,
        provider,
        payment: coreResult.payment,
      };
    } else {
      const checkout =
        provider === "midtrans"
          ? await createMidtransCheckout(checkoutInput)
          : await createPayPalCheckout(checkoutInput);
      sessionId = checkout.sessionId;
      responseBody = {
        ok: true,
        mode: "redirect",
        orderNo,
        provider,
        redirectUrl: checkout.redirectUrl,
      };
    }
  } catch (err) {
    console.error(
      isCoreMode
        ? "[billing/topup] midtrans core charge failed:"
        : "[billing/topup] gateway checkout failed:",
      err,
    );
    await admin.from("topup_orders").update({ status: "failed" }).eq("id", order.id);
    return { ok: false, status: 502, error: "Failed to initialize payment gateway" };
  }

  await admin.from("topup_orders").update({ provider_session_id: sessionId }).eq("id", order.id);

  await writeAuditLog(admin, {
    tenantId,
    actorUserId,
    actorRole,
    action: "wallet.topup_created",
    resourceType: "topup_order",
    resourceId: order.id,
    ipAddress: reqMeta.ipAddress,
    userAgent: reqMeta.userAgent,
    metadata: {
      order_no: orderNo,
      provider,
      payment_method: provider === "midtrans" ? midtransMethod : "paypal",
      mode: isCoreMode ? "core" : "redirect",
      total_minor: breakdown.totalMinor,
      gateway_fee_minor: breakdown.gatewayFeeMinor,
      bonus_credit_minor: breakdown.bonusCreditMinor,
      credit_amount_minor: breakdown.creditAmountMinor,
      currency,
    },
  });

  return { ok: true, body: responseBody };
}
