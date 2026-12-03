"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { organizationForAction } from "@/lib/auth/session";
import { createSessionServerClient } from "@/lib/supabase/server";
import { IMPORT_LIMIT, MEMBER_FIELDS, type MemberField, memberSchema } from "./service";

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
    const { data } = await duplicate;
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

export interface ImportRecipientsResult {
  ok: boolean;
  added: number;
  /** Rows skipped because a recipient with the same email already exists. */
  skipped: number;
}

/**
 * Adds many recipients at once (rows already read from the spreadsheet in the browser). Every row
 * is validated again here; rows whose email already exists in the organization are skipped.
 */
export async function importRecipients(
  slug: string,
  rows: unknown,
): Promise<ImportRecipientsResult> {
  const organization = await organizationForAction(slug);
  const parsed = z.array(memberSchema).max(IMPORT_LIMIT).safeParse(rows);
  if (!organization || !parsed.success) return { ok: false, added: 0, skipped: 0 };

  const sb = await createSessionServerClient();
  const emails = [...new Set(parsed.data.map((row) => row.email).filter(Boolean))] as string[];
  const existing = new Set<string>();
  for (let start = 0; start < emails.length; start += 200) {
    const { data, error } = await sb
      .from("members")
      .select("email")
      .eq("tenant_id", organization.id)
      .in("email", emails.slice(start, start + 200));
    if (error) {
      console.error("[members] import lookup failed:", error.message);
      return { ok: false, added: 0, skipped: 0 };
    }
    for (const row of data ?? []) if (row.email) existing.add(String(row.email).toLowerCase());
  }

  const seen = new Set<string>();
  const fresh = parsed.data.filter((row) => {
    if (!row.email) return true;
    if (existing.has(row.email) || seen.has(row.email)) return false;
    seen.add(row.email);
    return true;
  });

  let added = 0;
  for (let start = 0; start < fresh.length; start += 500) {
    const chunk = fresh
      .slice(start, start + 500)
      .map((row) => ({ ...row, tenant_id: organization.id }));
    const { error } = await sb.from("members").insert(chunk);
    if (error) {
      console.error("[members] import insert failed:", error.message);
      refresh();
      return { ok: false, added, skipped: parsed.data.length - fresh.length };
    }
    added += chunk.length;
  }
  refresh();
  return { ok: true, added, skipped: parsed.data.length - fresh.length };
}
