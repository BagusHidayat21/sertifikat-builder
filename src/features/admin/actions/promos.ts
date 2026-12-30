"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { platformViewerForAction } from "@/lib/auth/session";
import { createSessionServerClient } from "@/lib/supabase/server";
import type { AdminActionResult } from "./packages";

const upsertPromoSchema = z.object({
  id: z.uuid().nullable().optional(),
  code: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .regex(/^[A-Za-z0-9_-]+$/),
  appliesTo: z.enum(["topup", "issue", "renewal", "all"]),
  discountType: z.enum(["percent", "fixed_minor", "bonus_percent", "bonus_fixed_minor"]),
  discountValue: z.number().int().positive(),
  currency: z.enum(["IDR", "USD", "EUR", "SGD", "GBP"]).nullable().optional(),
  maxRedemptions: z.number().int().positive().nullable().optional(),
  validFrom: z.string().nullable().optional(),
  validUntil: z.string().nullable().optional(),
  tenantId: z.uuid().nullable().optional(),
  isActive: z.boolean().default(true),
});

const togglePromoSchema = z.object({
  id: z.uuid(),
  isActive: z.boolean(),
});

export async function upsertPromoCodeAction(
  input: z.infer<typeof upsertPromoSchema>,
): Promise<AdminActionResult> {
  const viewer = await platformViewerForAction("manage_promos");
  if (!viewer) return { ok: false, error: "forbidden" };

  const parsed = upsertPromoSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };

  const d = parsed.data;
  if (d.discountType === "percent" && d.discountValue > 100) {
    return { ok: false, error: "invalid" };
  }
  if (d.discountType === "bonus_percent" && d.discountValue > 500) {
    return { ok: false, error: "invalid" };
  }
  if (
    (d.discountType === "fixed_minor" || d.discountType === "bonus_fixed_minor") &&
    !d.currency
  ) {
    return { ok: false, error: "currency_required" };
  }

  const sb = await createSessionServerClient();
  const { error } = await sb.rpc("admin_upsert_promo_code", {
    p_id: d.id ?? null,
    p_code: d.code.toUpperCase(),
    p_applies_to: d.appliesTo,
    p_discount_type: d.discountType,
    p_discount_value: d.discountValue,
    p_currency: d.currency ?? null,
    p_max_redemptions: d.maxRedemptions ?? null,
    p_valid_from: d.validFrom || new Date().toISOString(),
    p_valid_until: d.validUntil || null,
    p_tenant_id: d.tenantId ?? null,
    p_is_active: d.isActive,
  });

  if (error) {
    if (error.code === "23505") return { ok: false, error: "duplicate" };
    console.error("[admin] upsertPromoCodeAction failed:", error.message);
    return { ok: false, error: "failed" };
  }

  revalidatePath("/admin/promos");
  return { ok: true };
}

export async function togglePromoCodeAction(
  input: z.infer<typeof togglePromoSchema>,
): Promise<AdminActionResult> {
  const viewer = await platformViewerForAction("manage_promos");
  if (!viewer) return { ok: false, error: "forbidden" };

  const parsed = togglePromoSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };

  const sb = await createSessionServerClient();
  const { error } = await sb.rpc("admin_toggle_promo_code", {
    p_id: parsed.data.id,
    p_is_active: parsed.data.isActive,
  });

  if (error) {
    console.error("[admin] togglePromoCodeAction failed:", error.message);
    return { ok: false, error: "failed" };
  }

  revalidatePath("/admin/promos");
  return { ok: true };
}
