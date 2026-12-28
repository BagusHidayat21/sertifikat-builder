"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { platformViewerForAction } from "@/lib/auth/session";
import { createSessionServerClient } from "@/lib/supabase/server";
import type { AdminActionResult } from "./packages";

const upsertPricingSchema = z.object({
  actionCode: z.enum(["issue_certificate", "renew_retention_10y", "esign_document"]),
  currency: z.enum(["IDR", "USD", "EUR", "SGD", "GBP"]),
  unitPriceMinor: z.number().int().min(0),
});

const updateSettingSchema = z.object({
  key: z.enum(["welcome_bonus_certificates", "default_tax_id_bps", "max_free_orgs_per_user"]),
  value: z.number().int().min(0).max(5000),
});

export async function upsertPricingAction(
  input: z.infer<typeof upsertPricingSchema>,
): Promise<AdminActionResult> {
  const viewer = await platformViewerForAction("manage_pricing");
  if (!viewer) return { ok: false, error: "forbidden" };

  const parsed = upsertPricingSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };

  const sb = await createSessionServerClient();
  const { error } = await sb.rpc("admin_upsert_pricing", {
    p_action_code: parsed.data.actionCode,
    p_currency: parsed.data.currency,
    p_unit_price_minor: parsed.data.unitPriceMinor,
  });

  if (error) {
    console.error("[admin] upsertPricingAction failed:", error.message);
    return { ok: false, error: "failed" };
  }

  revalidatePath("/admin/pricing");
  return { ok: true };
}

export async function updatePlatformSettingAction(
  input: z.infer<typeof updateSettingSchema>,
): Promise<AdminActionResult> {
  const viewer = await platformViewerForAction("manage_pricing");
  if (!viewer) return { ok: false, error: "forbidden" };

  const parsed = updateSettingSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };

  const sb = await createSessionServerClient();
  const { error } = await sb.rpc("admin_update_platform_setting", {
    p_key: parsed.data.key,
    p_value: parsed.data.value,
  });

  if (error) {
    console.error("[admin] updatePlatformSettingAction failed:", error.message);
    return { ok: false, error: "failed" };
  }

  revalidatePath("/admin/pricing");
  return { ok: true };
}
