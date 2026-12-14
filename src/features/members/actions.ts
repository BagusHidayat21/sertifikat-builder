"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { organizationForAction } from "@/lib/auth/session";
import { createSessionServerClient } from "@/lib/supabase/server";
import { mapInChunks, POSTGREST_IN_CHUNK } from "@/lib/utils/chunk";
import { searchPattern } from "@/lib/utils/list-params";
import {
  type DuplicateCandidate,
  type DuplicateCheckSummary,
  type ExistingRecipientSummary,
  type ExportableRecipient,
  findDuplicateRecipients,
} from "./recipients-utils";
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

export interface IssuedRecipientsResult {
  ok: boolean;
  /** One entry per input row: the recipient's id, or null when that row could not be saved. */
  ids: Array<string | null>;
  /** Recipients created now (the others already existed). */
  added: number;
}

/** Matching key of a recipient: the email, or the name when there is no email. */
const recipientKey = (row: { email: string | null; name: string }) =>
  row.email ? `e:${row.email}` : `n:${row.name.toLowerCase()}`;

/**
 * Saves the people of an Excel issue as recipients, so the file fills the recipient list as well as
 * the certificates. A person already in the organization (same email, or same name when neither
 * has an email) is reused and left untouched. Returns each row's recipient id so the certificate
 * can point to it. A row that fails validation gets null and is issued without a recipient.
 */
export async function saveIssuedRecipients(
  slug: string,
  rows: unknown,
): Promise<IssuedRecipientsResult> {
  const organization = await organizationForAction(slug);
  const list = z.array(z.unknown()).max(IMPORT_LIMIT).safeParse(rows);
  if (!organization || !list.success) return { ok: false, ids: [], added: 0 };

  const parsed = list.data.map((row) => {
    const result = memberSchema.safeParse(row);
    return result.success ? result.data : null;
  });
  const valid = parsed.filter((row) => row !== null);
  const sb = await createSessionServerClient();
  const known = new Map<string, string>();

  const emails = [...new Set(valid.map((row) => row.email).filter(Boolean))] as string[];
  for (let start = 0; start < emails.length; start += 200) {
    const { data, error } = await sb
      .from("members")
      .select("id, email")
      .eq("tenant_id", organization.id)
      .in("email", emails.slice(start, start + 200));
    if (error) {
      console.error("[members] issue lookup failed:", error.message);
      return { ok: false, ids: [], added: 0 };
    }
    for (const row of data ?? []) {
      const key = recipientKey({ email: String(row.email).toLowerCase(), name: "" });
      if (!known.has(key)) known.set(key, row.id as string);
    }
  }

  const names = [...new Set(valid.filter((row) => !row.email).map((row) => row.name))];
  for (let start = 0; start < names.length; start += 200) {
    const { data, error } = await sb
      .from("members")
      .select("id, name")
      .eq("tenant_id", organization.id)
      .is("email", null)
      .in("name", names.slice(start, start + 200));
    if (error) {
      console.error("[members] issue lookup failed:", error.message);
      return { ok: false, ids: [], added: 0 };
    }
    for (const row of data ?? []) {
      const key = recipientKey({ email: null, name: String(row.name) });
      if (!known.has(key)) known.set(key, row.id as string);
    }
  }

  const fresh = new Map<string, (typeof valid)[number]>();
  for (const row of valid) {
    const key = recipientKey(row);
    if (!known.has(key) && !fresh.has(key)) fresh.set(key, row);
  }

  let added = 0;
  const entries = [...fresh.entries()];
  for (let start = 0; start < entries.length; start += 500) {
    const chunk = entries.slice(start, start + 500);
    const { data, error } = await sb
      .from("members")
      .insert(chunk.map(([, row]) => ({ ...row, tenant_id: organization.id })))
      .select("id, email, name");
    if (error) {
      console.error("[members] issue insert failed:", error.message);
      continue;
    }
    for (const row of data ?? []) {
      const key = recipientKey({
        email: row.email ? String(row.email).toLowerCase() : null,
        name: String(row.name),
      });
      known.set(key, row.id as string);
      added++;
    }
  }
  return {
    ok: true,
    added,
    ids: parsed.map((row) => (row ? (known.get(recipientKey(row)) ?? null) : null)),
  };
}

const EXPORT_COLUMNS =
  "id, name, email, phone, organization, job, date_of_birth, address, city, notes, created_at, certificates(count)";
const MAX_BULK_RECIPIENTS = 5000;
const PAGE_CHUNK = 1000;

function mapExportRow(row: Record<string, unknown>): ExportableRecipient {
  return {
    id: row.id as string,
    name: row.name as string,
    email: (row.email as string | null) ?? null,
    phone: (row.phone as string | null) ?? null,
    organization: (row.organization as string | null) ?? null,
    job: (row.job as string | null) ?? null,
    dateOfBirth: (row.date_of_birth as string | null) ?? null,
    address: (row.address as string | null) ?? null,
    city: (row.city as string | null) ?? null,
    notes: (row.notes as string | null) ?? null,
    createdAt: row.created_at as string,
    certificates: (row.certificates as unknown as { count: number }[] | null)?.[0]?.count ?? 0,
  };
}

/** Deletes many recipients at once. Owners and managers only; chunked to keep PostgREST URLs short. */
export async function deleteRecipientsBulk(
  slug: string,
  ids: string[],
): Promise<{ ok: boolean; deleted: number }> {
  const organization = await organizationForAction(slug, ["owner", "manager"]);
  const parsed = z.array(idSchema).min(1).max(MAX_BULK_RECIPIENTS).safeParse(ids);
  if (!organization || !parsed.success) return { ok: false, deleted: 0 };

  const unique = [...new Set(parsed.data)];
  const sb = await createSessionServerClient();
  let deleted = 0;

  for (let start = 0; start < unique.length; start += POSTGREST_IN_CHUNK) {
    const chunk = unique.slice(start, start + POSTGREST_IN_CHUNK);
    const { data, error } = await sb
      .from("members")
      .delete()
      .eq("tenant_id", organization.id)
      .in("id", chunk)
      .select("id");
    if (error) {
      console.error("[members] bulk delete failed:", error.message);
      refresh();
      return { ok: false, deleted };
    }
    deleted += data?.length ?? 0;
  }

  refresh();
  return { ok: true, deleted };
}

/** Returns every recipient ID matching `q` across all pages (up to MAX_BULK_RECIPIENTS). */
export async function listMatchingRecipientIds(
  slug: string,
  q: string,
): Promise<{ ok: boolean; ids: string[] }> {
  const organization = await organizationForAction(slug);
  if (!organization) return { ok: false, ids: [] };

  const sb = await createSessionServerClient();
  const pattern = searchPattern(q);
  const ids: string[] = [];

  for (let offset = 0; offset < MAX_BULK_RECIPIENTS; offset += PAGE_CHUNK) {
    let query = sb
      .from("members")
      .select("id")
      .eq("tenant_id", organization.id)
      .order("created_at", { ascending: false })
      .range(offset, offset + PAGE_CHUNK - 1);
    if (pattern) {
      query = query.or(
        `name.ilike.${pattern},email.ilike.${pattern},organization.ilike.${pattern},city.ilike.${pattern}`,
      );
    }
    const { data, error } = await query;
    if (error) {
      console.error("[members] list ids failed:", error.message);
      return { ok: false, ids: [] };
    }
    for (const row of data ?? []) ids.push(row.id as string);
    if (!data || data.length < PAGE_CHUNK) break;
  }

  return { ok: true, ids };
}

/** Fetches recipients for Excel export — either specific selected IDs or all matching `q`. */
export async function exportRecipients(
  slug: string,
  options: { ids?: string[]; q?: string },
): Promise<{ ok: boolean; rows: ExportableRecipient[] }> {
  const organization = await organizationForAction(slug);
  if (!organization) return { ok: false, rows: [] };

  const sb = await createSessionServerClient();

  if (options.ids && options.ids.length > 0) {
    const parsed = z.array(idSchema).min(1).max(MAX_BULK_RECIPIENTS).safeParse(options.ids);
    if (!parsed.success) return { ok: false, rows: [] };
    const unique = [...new Set(parsed.data)];
    try {
      const batches = await mapInChunks(unique, POSTGREST_IN_CHUNK, 4, async (chunk) => {
        const { data, error } = await sb
          .from("members")
          .select(EXPORT_COLUMNS)
          .eq("tenant_id", organization.id)
          .in("id", chunk);
        if (error) throw new Error(error.message);
        return (data ?? []).map((row) => mapExportRow(row as unknown as Record<string, unknown>));
      });
      return { ok: true, rows: batches.flat() };
    } catch (error) {
      console.error("[members] export by ids failed:", error);
      return { ok: false, rows: [] };
    }
  }

  const pattern = searchPattern(options.q ?? "");
  const rows: ExportableRecipient[] = [];
  for (let offset = 0; offset < MAX_BULK_RECIPIENTS; offset += PAGE_CHUNK) {
    let query = sb
      .from("members")
      .select(EXPORT_COLUMNS)
      .eq("tenant_id", organization.id)
      .order("created_at", { ascending: false })
      .range(offset, offset + PAGE_CHUNK - 1);
    if (pattern) {
      query = query.or(
        `name.ilike.${pattern},email.ilike.${pattern},organization.ilike.${pattern},city.ilike.${pattern}`,
      );
    }
    const { data, error } = await query;
    if (error) {
      console.error("[members] export query failed:", error.message);
      return { ok: false, rows: [] };
    }
    for (const row of data ?? []) {
      rows.push(mapExportRow(row as unknown as Record<string, unknown>));
    }
    if (!data || data.length < PAGE_CHUNK) break;
  }

  return { ok: true, rows };
}

const duplicateCandidateSchema = z.object({
  name: z.string().trim().max(200),
  email: z.string().trim().max(254).nullable().optional(),
});

/**
 * Checks whether candidate recipients collide with existing org recipients by email or normalized name.
 * Used for non-blocking warnings before adding a single recipient or committing an Excel import.
 */
export async function checkDuplicateRecipients(
  slug: string,
  candidates: DuplicateCandidate[],
  excludeId?: string,
): Promise<{ ok: boolean } & DuplicateCheckSummary> {
  const empty: { ok: boolean } & DuplicateCheckSummary = {
    ok: false,
    emailDuplicates: 0,
    nameDuplicates: 0,
    sampleNames: [],
  };
  const organization = await organizationForAction(slug);
  const parsed = z.array(duplicateCandidateSchema).min(1).max(IMPORT_LIMIT).safeParse(candidates);
  const safeExclude = excludeId ? idSchema.safeParse(excludeId) : null;
  if (!organization || !parsed.success || (safeExclude && !safeExclude.success)) return empty;

  const sb = await createSessionServerClient();
  const existing: ExistingRecipientSummary[] = [];

  if (parsed.data.length === 1) {
    const single = parsed.data[0];
    if (single.name.length >= 2) {
      const { data } = await sb
        .from("members")
        .select("id, name, email")
        .eq("tenant_id", organization.id)
        .ilike("name", single.name)
        .limit(5);
      for (const row of data ?? []) {
        existing.push({
          id: row.id as string,
          name: row.name as string,
          email: (row.email as string | null) ?? null,
        });
      }
    }
    if (single.email) {
      const { data } = await sb
        .from("members")
        .select("id, name, email")
        .eq("tenant_id", organization.id)
        .ilike("email", single.email)
        .limit(5);
      for (const row of data ?? []) {
        if (!existing.some((item) => item.id === row.id)) {
          existing.push({
            id: row.id as string,
            name: row.name as string,
            email: (row.email as string | null) ?? null,
          });
        }
      }
    }
  } else {
    for (let offset = 0; offset < MAX_BULK_RECIPIENTS; offset += PAGE_CHUNK) {
      const { data, error } = await sb
        .from("members")
        .select("id, name, email")
        .eq("tenant_id", organization.id)
        .range(offset, offset + PAGE_CHUNK - 1);
      if (error) {
        console.error("[members] duplicate lookup failed:", error.message);
        return empty;
      }
      for (const row of data ?? []) {
        existing.push({
          id: row.id as string,
          name: row.name as string,
          email: (row.email as string | null) ?? null,
        });
      }
      if (!data || data.length < PAGE_CHUNK) break;
    }
  }

  return {
    ok: true,
    ...findDuplicateRecipients(parsed.data, existing, safeExclude?.data),
  };
}
