import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auditRequestMeta } from "@/lib/audit/server";
import { checkTenantAccess, getSupabaseAdmin, requireUser } from "@/lib/auth/server-auth";
import { createTopupOrder } from "@/features/billing/create-topup-order";
import { checkRateLimit } from "@/lib/security/rate-limit";

const bodySchema = z.object({
  tenantId: z.uuid(),
  subtotalMinor: z.number().int().positive(),
  packageId: z.uuid().optional(),
  promoCode: z.string().trim().max(64).optional(),
  paymentMethod: z.enum(["qris", "va", "ewallet", "card"]).optional(),
  vaBank: z.enum(["bca", "bni", "bri", "mandiri", "permata", "cimb"]).optional(),
  ewalletChannel: z.enum(["gopay", "shopeepay"]).optional(),
});

/**
 * POST /api/billing/topup  { tenantId, subtotalMinor }
 *
 * TENANT (owner only): creates a pending top-up order and returns the hosted
 * Midtrans (IDR) or PayPal (Global) checkout redirect URL or Core API payment details.
 */
export async function POST(request: NextRequest) {
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;

  try {
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    const access = await checkTenantAccess(auth.ctx, parsed.data.tenantId, ["owner"]);
    if (!access.ok) return access.response;

    const rl = checkRateLimit(`topup:${parsed.data.tenantId}`, 15, 60_000);
    if (!rl.ok) {
      return NextResponse.json(
        { error: "Too many top-up requests. Please retry shortly." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
      );
    }

    const result = await createTopupOrder(getSupabaseAdmin(), {
      ...parsed.data,
      actorUserId: auth.ctx.user.id,
      actorEmail: auth.ctx.user.email,
      actorRole: access.ctx.role,
      reqMeta: auditRequestMeta(request),
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json(result.body);
  } catch (err) {
    console.error("[billing/topup] unexpected error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
