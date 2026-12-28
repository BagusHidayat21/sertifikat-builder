"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { platformViewerForAction } from "@/lib/auth/session";
import { createSessionServerClient } from "@/lib/supabase/server";

const CURRENCIES = ["IDR", "USD", "EUR", "SGD", "GBP"] as const;

const upsertPackageSchema = z.object({
  id: z.uuid().nullable().optional(),
  currency: z.enum(CURRENCIES),
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(160).nullable().optional(),
  priceMinor: z.number().int().positive(),
  creditAmountMinor: z.number().int().positive(),
  bonusCreditMinor: z.number().int().min(0).default(0),
  sortOrder: z.number().int().min(0).max(999).default(0),
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

const reorderSchema = z.object({
  currency: z.enum(CURRENCIES),
  packageIds: z.array(z.uuid()).min(1).max(100),
});

const toggleSchema = z.object({
  id: z.uuid(),
  isActive: z.boolean(),
});

export type AdminActionResult = { ok: true } | { ok: false; error: string };

export async function upsertTopupPackageAction(
  input: z.infer<typeof upsertPackageSchema>,
): Promise<AdminActionResult> {
  const viewer = await platformViewerForAction("manage_pricing");
  if (!viewer) return { ok: false, error: "forbidden" };

  const parsed = upsertPackageSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };

  const sb = await createSessionServerClient();
  const { error } = await sb.rpc("admin_upsert_topup_package", {
    p_id: parsed.data.id ?? null,
    p_currency: parsed.data.currency,
    p_name: parsed.data.name,
    p_description: parsed.data.description || null,
    p_price_minor: parsed.data.priceMinor,
    p_credit_amount_minor: parsed.data.creditAmountMinor,
    p_bonus_credit_minor: parsed.data.bonusCreditMinor,
    p_sort_order: parsed.data.sortOrder,
    p_is_featured: parsed.data.isFeatured,
    p_is_active: parsed.data.isActive,
  });

  if (error) {
    console.error("[admin] upsertTopupPackageAction failed:", error.message);
    return { ok: false, error: "failed" };
  }

  revalidatePath("/admin/packages");
  return { ok: true };
}

export async function reorderTopupPackagesAction(
  input: z.infer<typeof reorderSchema>,
): Promise<AdminActionResult> {
  const viewer = await platformViewerForAction("manage_pricing");
  if (!viewer) return { ok: false, error: "forbidden" };

  const parsed = reorderSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };

  const sb = await createSessionServerClient();
  const { error } = await sb.rpc("admin_reorder_topup_packages", {
    p_currency: parsed.data.currency,
    p_package_ids: parsed.data.packageIds,
  });

  if (error) {
    console.error("[admin] reorderTopupPackagesAction failed:", error.message);
    return { ok: false, error: "failed" };
  }

  revalidatePath("/admin/packages");
  return { ok: true };
}

export async function toggleTopupPackageAction(
  input: z.infer<typeof toggleSchema>,
): Promise<AdminActionResult> {
  const viewer = await platformViewerForAction("manage_pricing");
  if (!viewer) return { ok: false, error: "forbidden" };

  const parsed = toggleSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };

  const sb = await createSessionServerClient();
  const { error } = await sb.rpc("admin_toggle_topup_package", {
    p_id: parsed.data.id,
    p_is_active: parsed.data.isActive,
  });

  if (error) {
    console.error("[admin] toggleTopupPackageAction failed:", error.message);
    return { ok: false, error: "failed" };
  }

  revalidatePath("/admin/packages");
  return { ok: true };
}
