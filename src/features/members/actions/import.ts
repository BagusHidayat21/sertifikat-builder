"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { organizationForAction } from "@/lib/auth/session";
import { createSessionServerClient } from "@/lib/supabase/server";
import { mapInChunks, POSTGREST_IN_CHUNK } from "@/lib/utils/chunk";
import {
  type DuplicateCandidate,
  type DuplicateCheckSummary,
  type ExistingRecipientSummary,
  findDuplicateRecipients,
} from "../recipients-utils";
import { IMPORT_LIMIT, memberSchema } from "../service";

const idSchema = z.uuid();

export interface ImportRecipientsResult {
  ok: boolean;
  added: number;
  /** Rows skipped because a recipient with the same email already exists. */
  skipped: number;
}

/** Matching key of a recipient: lowercased email, or lowercased name when there is no email. */
const recipientKey = (row: { email: string | null; name: string }) =>
  row.email ? `e:${row.email.trim().toLowerCase()}` : `n:${row.name.trim().toLowerCase()}`;

function normalizeEmailOrNull(email: string | null | undefined): string | null {
  const cleaned = email?.trim().toLowerCase();
  return cleaned || null;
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
  const emails = [
    ...new Set(parsed.data.map((row) => normalizeEmailOrNull(row.email)).filter(Boolean)),
  ] as string[];
  const existing = new Set<string>();

  try {
    const emailChunks = await mapInChunks(emails, POSTGREST_IN_CHUNK, 4, async (chunk) => {
      const { data, error } = await sb
        .from("members")
        .select("email")
        .eq("tenant_id", organization.id)
        .in("email", chunk);
      if (error) throw new Error(error.message);
      return (data ?? [])
        .map((row) => (row.email ? String(row.email).trim().toLowerCase() : ""))
        .filter(Boolean);
    });
    for (const email of emailChunks.flat()) existing.add(email);
  } catch (error) {
    console.error("[members] import lookup failed:", error);
    return { ok: false, added: 0, skipped: 0 };
  }

  const seen = new Set<string>();
  const fresh = parsed.data
    .map((row) => ({ ...row, email: normalizeEmailOrNull(row.email) }))
    .filter((row) => {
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

/**
 * Saves the people of an Excel issue as recipients, so the file fills the recipient list as well as
 * the certificates. A person already in the organization (same email, or same name when neither
 * has an email) is reused and left untouched. Returns each row's recipient id so the certificate
 * can point to it.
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
    if (!result.success) return null;
    return { ...result.data, email: normalizeEmailOrNull(result.data.email) };
  });
  const valid = parsed.filter((row) => row !== null);
  const sb = await createSessionServerClient();
  const known = new Map<string, string>();

  const emails = [...new Set(valid.map((row) => row.email).filter(Boolean))] as string[];
  const names = [...new Set(valid.filter((row) => !row.email).map((row) => row.name))];

  try {
    await Promise.all([
      mapInChunks(emails, POSTGREST_IN_CHUNK, 4, async (chunk) => {
        const { data, error } = await sb
          .from("members")
          .select("id, email")
          .eq("tenant_id", organization.id)
          .in("email", chunk);
        if (error) throw new Error(error.message);
        for (const row of data ?? []) {
          const key = recipientKey({ email: String(row.email), name: "" });
          if (!known.has(key)) known.set(key, row.id as string);
        }
      }),
      mapInChunks(names, POSTGREST_IN_CHUNK, 4, async (chunk) => {
        const { data, error } = await sb
          .from("members")
          .select("id, name")
          .eq("tenant_id", organization.id)
          .is("email", null)
          .in("name", chunk);
        if (error) throw new Error(error.message);
        for (const row of data ?? []) {
          const key = recipientKey({ email: null, name: String(row.name) });
          if (!known.has(key)) known.set(key, row.id as string);
        }
      }),
    ]);
  } catch (error) {
    console.error("[members] issue lookup failed:", error);
    return { ok: false, ids: [], added: 0 };
  }

  const fresh = new Map<string, (typeof valid)[number]>();
  for (const row of valid) {
    const key = recipientKey(row);
    if (!known.has(key) && !fresh.has(key)) fresh.set(key, row);
  }

  let added = 0;
  let hadError = false;
  const entries = [...fresh.entries()];
  for (let start = 0; start < entries.length; start += 500) {
    const chunk = entries.slice(start, start + 500);
    const { data, error } = await sb
      .from("members")
      .insert(chunk.map(([, row]) => ({ ...row, tenant_id: organization.id })))
      .select("id, email, name");
    if (error) {
      console.error("[members] issue insert failed:", error.message);
      hadError = true;
      continue;
    }
    for (const row of data ?? []) {
      const key = recipientKey({
        email: row.email ? String(row.email) : null,
        name: String(row.name),
      });
      known.set(key, row.id as string);
      added++;
    }
  }
  if (added > 0) refresh();
  return {
    ok: !hadError,
    added,
    ids: parsed.map((row) => (row ? (known.get(recipientKey(row)) ?? null) : null)),
  };
}

const duplicateCandidateSchema = z.object({
  name: z.string().trim().max(200),
  email: z.string().trim().max(254).nullable().optional(),
});

/**
 * Checks whether candidate recipients collide with existing org recipients by email or normalized name.
 * Uses targeted chunked queries on candidate emails/names instead of scanning the entire org table.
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
  const byId = new Map<string, ExistingRecipientSummary>();
  const addRows = (rows: Array<{ id: unknown; name: unknown; email: unknown }> | null) => {
    for (const row of rows ?? []) {
      const id = row.id as string;
      if (!byId.has(id)) {
        byId.set(id, {
          id,
          name: row.name as string,
          email: (row.email as string | null) ?? null,
        });
      }
    }
  };

  try {
    if (parsed.data.length === 1) {
      const single = parsed.data[0];
      const tasks: Promise<void>[] = [];
      if (single.name.length >= 2) {
        tasks.push(
          Promise.resolve(
            sb
              .from("members")
              .select("id, name, email")
              .eq("tenant_id", organization.id)
              .ilike("name", single.name)
              .limit(5),
          ).then(({ data, error }) => {
            if (error) throw new Error(error.message);
            addRows(data);
          }),
        );
      }
      const normalizedEmail = normalizeEmailOrNull(single.email);
      if (normalizedEmail) {
        tasks.push(
          Promise.resolve(
            sb
              .from("members")
              .select("id, name, email")
              .eq("tenant_id", organization.id)
              .ilike("email", normalizedEmail)
              .limit(5),
          ).then(({ data, error }) => {
            if (error) throw new Error(error.message);
            addRows(data);
          }),
        );
      }
      await Promise.all(tasks);
    } else {
      const candidateEmails = [
        ...new Set(parsed.data.map((c) => normalizeEmailOrNull(c.email)).filter(Boolean)),
      ] as string[];
      const candidateNames = [
        ...new Set(parsed.data.map((c) => c.name.trim()).filter((n) => n.length >= 2)),
      ];

      await Promise.all([
        mapInChunks(candidateEmails, POSTGREST_IN_CHUNK, 4, async (chunk) => {
          const { data, error } = await sb
            .from("members")
            .select("id, name, email")
            .eq("tenant_id", organization.id)
            .in("email", chunk);
          if (error) throw new Error(error.message);
          addRows(data);
        }),
        mapInChunks(candidateNames, POSTGREST_IN_CHUNK, 4, async (chunk) => {
          const { data, error } = await sb
            .from("members")
            .select("id, name, email")
            .eq("tenant_id", organization.id)
            .in("name", chunk);
          if (error) throw new Error(error.message);
          addRows(data);
        }),
      ]);
    }
  } catch (error) {
    console.error("[members] duplicate lookup failed:", error);
    return empty;
  }

  return {
    ok: true,
    ...findDuplicateRecipients(parsed.data, [...byId.values()], safeExclude?.data),
  };
}
