"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getViewer } from "@/lib/auth/session";
import { createSessionServerClient } from "@/lib/supabase/server";
import { organizationTypes } from "./content";

export type CreateOrganizationState = { error?: "forbidden" | "name" | "failed"; name?: string };

const createSchema = z.object({
  name: z.string().trim().min(2).max(100),
  type: z.enum(organizationTypes.map((type) => type.value) as [string, ...string[]]),
});

/**
 * Creates an organization for the signed-in user and opens it. The database makes the creator
 * its owner member (trigger) and gives it a unique slug; RLS allows the insert only for
 * dashboard roles, and the global owner role is checked here as well.
 */
export async function createOrganization(
  _previous: CreateOrganizationState,
  formData: FormData,
): Promise<CreateOrganizationState> {
  const viewer = await getViewer();
  if (!viewer) redirect("/masuk?next=/dashboard/baru");
  if (viewer.role !== "owner") return { error: "forbidden" };

  const parsed = createSchema.safeParse({
    name: formData.get("name"),
    type: formData.get("type"),
  });
  if (!parsed.success) return { error: "name", name: String(formData.get("name") ?? "") };

  const sb = await createSessionServerClient();
  const { data, error } = await sb
    .from("tenants")
    .insert({ name: parsed.data.name, tenant_type: parsed.data.type, owner_user_id: viewer.id })
    .select("slug")
    .single();
  if (error || !data) {
    console.error("[tenants] create failed:", error?.message);
    return { error: "failed", name: parsed.data.name };
  }
  redirect(`/org/${data.slug as string}`);
}
