import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auditRequestMeta, writeAuditLog } from "@/lib/audit/server";
import { checkTenantAccess, getSupabaseAdmin, requireUser } from "@/lib/auth/server-auth";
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
} from "@/lib/billing/topup";
import { resolveTopupPromo } from "@/lib/billing/topup-promo";
import { normalizeCurrency } from "@/features/billing";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { getSiteUrl } from "@/lib/utils/site-url";

const bodySchema = z.object({
  tenantId: z.uuid(),
  subtotalMinor: z.number().int().positive(),
  promoCode: z.string().trim().max(64).optional(),
  paymentMethod: z.enum(["qris", "va", "ewallet", "card"]).optional(),
  vaBank: z.enum(["bca", "bni", "bri", "mandiri", "permata", "cimb"]).optional(),
  ewalletChannel: z.enum(["gopay", "shopeepay"]).optional(),
});

/**
 * POST /api/billing/topup  { tenantId, subtotalMinor }
 *
 * TENANT (owner only): creates a pending top-up order and returns the hosted
 * Midtrans (IDR) or PayPal (Global) checkout redirect URL.
 */
export async function POST(request: NextRequest) {
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;

  try {
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    const { tenantId, subtotalMinor, promoCode, paymentMethod, vaBank, ewalletChannel } = parsed.data;
    const midtransMethod = paymentMethod ?? "qris";
    const access = await checkTenantAccess(auth.ctx, tenantId, ["owner"]);
    if (!access.ok) return access.response;

    const rl = checkRateLimit(`topup:${tenantId}`, 15, 60_000);
    if (!rl.ok) {
      return NextResponse.json(
        { error: "Too many top-up requests. Please retry shortly." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
      );
    }

    const admin = getSupabaseAdmin();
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
      return NextResponse.json({ error: "Organization is inactive or suspended" }, { status: 403 });
    }
    if (tenant.billing_exempt) {
      return NextResponse.json({ error: "Internal organization does not require top-up" }, { status: 400 });
    }

    const currency = normalizeCurrency(
      (wallet?.currency as string | undefined) ?? (tenant.billing_currency as string | undefined),
    );
    const minMinor = MIN_TOPUP_MINOR[currency];
    const maxMinor = MAX_TOPUP_MINOR[currency];
    if (subtotalMinor < minMinor || subtotalMinor > maxMinor) {
      return NextResponse.json({ error: "Top-up amount is out of range" }, { status: 400 });
    }

    const provider = gatewayForCurrency(currency);
    if (provider === "midtrans" && !isMidtransConfigured()) {
      return NextResponse.json({ error: "Midtrans gateway is not configured yet" }, { status: 503 });
    }
    if (provider === "paypal" && !isPayPalConfigured()) {
      return NextResponse.json({ error: "PayPal gateway is not configured yet" }, { status: 503 });
    }

    let discountMinor = 0;
    let bonusCreditMinor = 0;
    let promoCodeId: string | null = null;
    if (promoCode && promoCode.trim().length > 0) {
      const promo = await resolveTopupPromo(admin, {
        tenantId,
        currency,
        subtotalMinor,
        promoCode,
      });
      if (!promo.valid) {
        return NextResponse.json({ error: "Invalid promo code" }, { status: 400 });
      }
      discountMinor = promo.discountMinor;
      bonusCreditMinor = promo.bonusCreditMinor;
      promoCodeId = promo.promoId;
    }

    const defaultIdBps = Number(taxSetting?.value ?? 1100);
    const taxRateBps = currency === "IDR" && Number.isFinite(defaultIdBps) ? defaultIdBps : 0;
    const breakdown = computeTopupBreakdown(
      currency,
      subtotalMinor,
      taxRateBps,
      discountMinor,
      midtransMethod,
      bonusCreditMinor,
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
        promo_code_id: promoCodeId,
        provider,
        status: "pending",
        created_by: auth.ctx.user.id,
      })
      .select("id")
      .single();

    if (insertError || !order) {
      console.error("[billing/topup] order insert failed:", insertError?.message);
      return NextResponse.json({ error: "Failed to create top-up order" }, { status: 500 });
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
      customerEmail: tenant.billing_email || auth.ctx.user.email || "billing@certify.local",
      customerName: tenant.name || auth.ctx.user.email || "Certify Customer",
      description: `Certify Credits (${orderNo})`,
      returnUrl:
        provider === "paypal"
          ? `${billingUrl}?topup=paypal_return&order=${encodeURIComponent(orderNo)}`
          : `${billingUrl}?topup=success&order=${encodeURIComponent(orderNo)}`,
      cancelUrl: `${billingUrl}?topup=cancelled&order=${encodeURIComponent(orderNo)}`,
      ...(provider === "midtrans"
        ? { enabledPayments: MIDTRANS_PAYMENT_METHODS[midtransMethod].enabledPayments }
        : {}),
    };

    const reqMeta = auditRequestMeta(request);
    if (provider === "midtrans" && midtransMethod !== "card") {
      let coreResult;
      try {
        coreResult = await createMidtransCoreCharge({
          ...checkoutInput,
          method: midtransMethod,
          vaBank,
          ewalletChannel,
        });
      } catch (err) {
        console.error("[billing/topup] midtrans core charge failed:", err);
        await admin.from("topup_orders").update({ status: "failed" }).eq("id", order.id);
        return NextResponse.json({ error: "Failed to initialize payment gateway" }, { status: 502 });
      }

      await admin
        .from("topup_orders")
        .update({ provider_session_id: coreResult.sessionId })
        .eq("id", order.id);

      await writeAuditLog(admin, {
        tenantId,
        actorUserId: auth.ctx.user.id,
        actorRole: access.ctx.role,
        action: "wallet.topup_created",
        resourceType: "topup_order",
        resourceId: order.id,
        ipAddress: reqMeta.ipAddress,
        userAgent: reqMeta.userAgent,
        metadata: {
          order_no: orderNo,
          provider,
          payment_method: midtransMethod,
          mode: "core",
          total_minor: breakdown.totalMinor,
          gateway_fee_minor: breakdown.gatewayFeeMinor,
          bonus_credit_minor: breakdown.bonusCreditMinor,
          credit_amount_minor: breakdown.creditAmountMinor,
          currency,
        },
      });

      return NextResponse.json({
        ok: true,
        mode: "core",
        orderNo,
        provider,
        payment: coreResult.payment,
      });
    }

    let checkout;
    try {
      checkout =
        provider === "midtrans"
          ? await createMidtransCheckout(checkoutInput)
          : await createPayPalCheckout(checkoutInput);
    } catch (err) {
      console.error("[billing/topup] gateway checkout failed:", err);
      await admin.from("topup_orders").update({ status: "failed" }).eq("id", order.id);
      return NextResponse.json({ error: "Failed to initialize payment gateway" }, { status: 502 });
    }

    await admin
      .from("topup_orders")
      .update({ provider_session_id: checkout.sessionId })
      .eq("id", order.id);

    await writeAuditLog(admin, {
      tenantId,
      actorUserId: auth.ctx.user.id,
      actorRole: access.ctx.role,
      action: "wallet.topup_created",
      resourceType: "topup_order",
      resourceId: order.id,
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
      metadata: {
        order_no: orderNo,
        provider,
        payment_method: provider === "midtrans" ? midtransMethod : "paypal",
        mode: "redirect",
        total_minor: breakdown.totalMinor,
        gateway_fee_minor: breakdown.gatewayFeeMinor,
        bonus_credit_minor: breakdown.bonusCreditMinor,
        credit_amount_minor: breakdown.creditAmountMinor,
        currency,
      },
    });

    return NextResponse.json({
      ok: true,
      mode: "redirect",
      orderNo,
      provider,
      redirectUrl: checkout.redirectUrl,
    });
  } catch (err) {
    console.error("[billing/topup] unexpected error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
