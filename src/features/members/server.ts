import "server-only";

import { cache } from "react";
import { createSessionServerClient } from "@/lib/supabase/server";
import { pageRange, PAGE_SIZE, searchPattern } from "@/lib/utils/list-params";
import type { Member } from "./types";

/** A recipient as the dashboard lists it. Personal data: tenant members only (RLS). */
export interface RecipientRow {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  organization: string | null;
  job: string | null;
  dateOfBirth: string | null;
  address: string | null;
  city: string | null;
  notes: string | null;
  createdAt: string;
  /** Certificates issued to this recipient. */
  certificates: number;
}

const COLUMNS =
  "id, name, email, phone, organization, job, date_of_birth, address, city, notes, created_at, certificates(count)";

/** One page of an organization's recipients, newest first, optionally filtered by `q`. */
export const listRecipients = cache(
  async (
    tenantId: string,
    q: string,
    page: number,
    perPage: number = PAGE_SIZE,
  ): Promise<{ rows: RecipientRow[]; total: number }> => {
    const sb = await createSessionServerClient();
    const { from, to } = pageRange(page, perPage);
    let query = sb
      .from("members")
      .select(COLUMNS, { count: "exact" })
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false })
      .range(from, to);
    const pattern = searchPattern(q);
    if (pattern) {
      query = query.or(
        `name.ilike.${pattern},email.ilike.${pattern},organization.ilike.${pattern},city.ilike.${pattern}`,
      );
    }
    const { data, error, count } = await query;
    if (error) throw new Error(`Loading recipients failed: ${error.message}`);

    return {
      total: count ?? 0,
      rows: (data ?? []).map((row) => ({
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
      })),
    };
  },
);

/** Most recipients an issue can pick from at once. */
export const ISSUE_RECIPIENT_LIMIT = 2000;

/**
 * Every recipient of an organization (up to the limit), alphabetical, for picking who gets a
 * certificate. Only the fields the generator and the picker use.
 */
export const listIssueRecipients = cache(async (tenantId: string): Promise<Member[]> => {
  const sb = await createSessionServerClient();
  const { data, error } = await sb
    .from("members")
    .select("id, tenant_id, name, email, organization, phone, job, city, address, date_of_birth")
    .eq("tenant_id", tenantId)
    .order("name", { ascending: true })
    .limit(ISSUE_RECIPIENT_LIMIT);
  if (error) throw new Error(`Loading recipients for issuing failed: ${error.message}`);
  return (data ?? []) as Member[];
});
