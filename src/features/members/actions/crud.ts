"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { organizationForAction } from "@/lib/auth/session";
import { createSessionServerClient } from "@/lib/supabase/server";
import { MEMBER_FIELDS, type MemberField, memberSchema } from "../service";

export interface SaveRecipientState {
  ok?: boolean;
  error?: "forbidden" | "failed" | "emailTaken";
  /** Fields that failed validation. */
  invalid?: MemberField[];
}

const idSchema = z.uuid();

/**
 * Adds a recipient, or updates one when the form carries `id`. Any member of the organization may
 * do this (RLS: members_all_tenant_member); the tenant always comes from the slug's membership.
 */
export async function saveRecipient(
  slug: string,
  _previous: SaveRecipientState,
  formData: FormData,
): Promise<SaveRecipientState> {
  const organization = await organizationForAction(slug);
  if (!organization) return { error: "forbidden" };

  const parsed = memberSchema.safeParse(
    Object.fromEntries(MEMBER_FIELDS.map((field) => [field, formData.get(field)])),
  );
  if (!parsed.success) {
    return {
      invalid: [...new Set(parsed.error.issues.map((issue) => issue.path[0] as MemberField))],
    };
  }
  const rawId = formData.get("id");
  const id = rawId ? idSchema.safeParse(rawId) : null;
  if (id && !id.success) return { error: "failed" };

  const sb = await createSessionServerClient();
  if (parsed.data.email) {
    let duplicate = sb
      .from("members")
      .select("id")
      .eq("tenant_id", organization.id)
      .ilike("email", parsed.data.email)
      .limit(1);
    if (id?.success) duplicate = duplicate.neq("id", id.data);
    const { data, error: dupError } = await duplicate;
    if (dupError) {
      console.error("[members] duplicate email check failed:", dupError.message);
      return { error: "failed" };
    }
    if (data && data.length > 0) return { error: "emailTaken", invalid: ["email"] };
  }

  const { error } = id?.success
    ? await sb
        .from("members")
        .update(parsed.data)
        .eq("id", id.data)
        .eq("tenant_id", organization.id)
    : await sb.from("members").insert({ ...parsed.data, tenant_id: organization.id });
  if (error) {
    console.error("[members] save failed:", error.message);
    return { error: "failed" };
  }
  refresh();
  return { ok: true };
}

/** Deletes a recipient. Owners and managers only; issued certificates keep their copy of the name. */
export async function deleteRecipient(slug: string, id: string): Promise<{ ok: boolean }> {
  const organization = await organizationForAction(slug, ["owner", "manager"]);
  const parsedId = idSchema.safeParse(id);
  if (!organization || !parsedId.success) return { ok: false };

  const sb = await createSessionServerClient();
  const { error } = await sb
    .from("members")
    .delete()
    .eq("id", parsedId.data)
    .eq("tenant_id", organization.id);
  if (error) {
    console.error("[members] delete failed:", error.message);
    return { ok: false };
  }
  refresh();
  return { ok: true };
}
