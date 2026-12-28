"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { canPlatform } from "@/lib/auth/permissions";
import { platformViewerForAction } from "@/lib/auth/session";
import { createSessionServerClient } from "@/lib/supabase/server";
import type { AdminActionResult } from "./packages";

const adjustWalletSchema = z.object({
  tenantId: z.uuid(),
  amountMinor: z
    .number()
    .int()
    .refine((n) => n !== 0),
  reason: z.string().trim().min(3).max(240),
});

const updateFlagsSchema = z.object({
  tenantId: z.uuid(),
  isSuspended: z.boolean().optional(),
  billingExempt: z.boolean().optional(),
  reason: z.string().trim().min(3).max(240),
});

export async function adjustTenantWalletAction(
  input: z.infer<typeof adjustWalletSchema>,
): Promise<AdminActionResult> {
  const viewer = await platformViewerForAction("adjust_wallet");
  if (!viewer) return { ok: false, error: "forbidden" };

  const parsed = adjustWalletSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };

  const sb = await createSessionServerClient();
  const { error } = await sb.rpc("admin_adjust_wallet", {
    p_tenant_id: parsed.data.tenantId,
    p_amount_minor: parsed.data.amountMinor,
    p_reason: parsed.data.reason,
  });

  if (error) {
    if (error.message.includes("INSUFFICIENT_CREDITS")) {
      return { ok: false, error: "insufficient_credits" };
    }
    console.error("[admin] adjustTenantWalletAction failed:", error.message);
    return { ok: false, error: "failed" };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/tenants");
  revalidatePath(`/admin/tenants/${parsed.data.tenantId}`);
  return { ok: true };
}

export async function updateTenantFlagsAction(
  input: z.infer<typeof updateFlagsSchema>,
): Promise<AdminActionResult> {
  const viewer = await platformViewerForAction("suspend_tenant_billing");
  if (!viewer) return { ok: false, error: "forbidden" };

  const parsed = updateFlagsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };

  if (
    parsed.data.billingExempt !== undefined &&
    !canPlatform(viewer.platformRole, "manage_pricing")
  ) {
    return { ok: false, error: "forbidden" };
  }

  const sb = await createSessionServerClient();
  const { error } = await sb.rpc("admin_update_tenant_flags", {
    p_tenant_id: parsed.data.tenantId,
    p_is_suspended: parsed.data.isSuspended ?? null,
    p_billing_exempt: parsed.data.billingExempt ?? null,
    p_reason: parsed.data.reason,
  });

  if (error) {
    console.error("[admin] updateTenantFlagsAction failed:", error.message);
    return { ok: false, error: "failed" };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/tenants");
  revalidatePath(`/admin/tenants/${parsed.data.tenantId}`);
  return { ok: true };
}
