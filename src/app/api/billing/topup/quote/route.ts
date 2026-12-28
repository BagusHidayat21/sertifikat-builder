import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkTenantAccess, getSupabaseAdmin, requireUser } from "@/lib/auth/server-auth";
import { normalizeCurrencyCode } from "@/lib/billing/topup";
import { resolveTopupPromo } from "@/lib/billing/topup-promo";
import { checkRateLimit } from "@/lib/security/rate-limit";

const bodySchema = z.object({
  tenantId: z.uuid(),
  subtotalMinor: z.number().int().positive(),
  promoCode: z.string().trim().min(1).max(64),
});

/**
 * POST /api/billing/topup/quote  { tenantId, subtotalMinor, promoCode }
 *
 * TENANT (owner only): validates a top-up promo code and returns its discount amount.
 */
export async function POST(request: NextRequest) {
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const { tenantId, subtotalMinor, promoCode } = parsed.data;
  const access = await checkTenantAccess(auth.ctx, tenantId, ["owner"]);
  if (!access.ok) return access.response;

  const rl = checkRateLimit(`topup-quote:${tenantId}`, 30, 60_000);
  if (!rl.ok) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
    );
  }

  const admin = getSupabaseAdmin();
  const [{ data: tenant }, { data: wallet }] = await Promise.all([
    admin.from("tenants").select("billing_currency").eq("id", tenantId).maybeSingle(),
    admin.from("tenant_wallets").select("currency").eq("tenant_id", tenantId).maybeSingle(),
  ]);
  const currency = normalizeCurrencyCode(
    (wallet?.currency as string | undefined) ?? (tenant?.billing_currency as string | undefined),
  );

  const promo = await resolveTopupPromo(admin, {
    tenantId,
    currency,
    subtotalMinor,
    promoCode,
  });

  if (!promo.valid) {
    return NextResponse.json({
      ok: true,
      valid: false,
      code: promoCode.toUpperCase(),
      discountType: null,
      discountMinor: 0,
      bonusCreditMinor: 0,
      error: promo.error,
    });
  }

  return NextResponse.json({
    ok: true,
    valid: true,
    code: promo.code,
    discountType: promo.discountType,
    discountMinor: promo.discountMinor,
    bonusCreditMinor: promo.bonusCreditMinor,
    error: null,
  });
}
