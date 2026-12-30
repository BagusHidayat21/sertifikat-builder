import "server-only";

import { relationString } from "@/lib/supabase/relation";
import { createSessionServerClient } from "@/lib/supabase/server";
import { searchPattern } from "@/lib/utils/list-params";
import {
  SUPPORT_CATEGORIES,
  SUPPORT_PRIORITIES,
  SUPPORT_STATUSES,
  type SupportTicketCategory,
  type SupportTicketPriority,
  type SupportTicketRow,
  type SupportTicketStatus,
} from "./types";

function isMissingTableError(error: { code?: string } | null): boolean {
  return error?.code === "42P01" || error?.code === "PGRST205";
}

function asCategory(value: unknown): SupportTicketCategory {
  return (SUPPORT_CATEGORIES as readonly string[]).includes(String(value))
    ? (String(value) as SupportTicketCategory)
    : "other";
}

function asPriority(value: unknown): SupportTicketPriority {
  return (SUPPORT_PRIORITIES as readonly string[]).includes(String(value))
    ? (String(value) as SupportTicketPriority)
    : "normal";
}

function asStatus(value: unknown): SupportTicketStatus {
  return (SUPPORT_STATUSES as readonly string[]).includes(String(value))
    ? (String(value) as SupportTicketStatus)
    : "open";
}

async function resolveProfiles(
  sb: Awaited<ReturnType<typeof createSessionServerClient>>,
  ids: string[],
): Promise<Map<string, { fullName: string | null; email: string | null }>> {
  const map = new Map<string, { fullName: string | null; email: string | null }>();
  const unique = [...new Set(ids.filter(Boolean))];
  if (unique.length === 0) return map;

  const { data } = await sb.from("profiles").select("id, full_name, email").in("id", unique);
  for (const row of data ?? []) {
    map.set(String(row.id), {
      fullName: (row.full_name as string | null) ?? null,
      email: (row.email as string | null) ?? null,
    });
  }
  return map;
}

function mapRow(
  row: Record<string, unknown>,
  profiles: Map<string, { fullName: string | null; email: string | null }>,
): SupportTicketRow {
  const createdBy = String(row.created_by);
  const creator = profiles.get(createdBy);
  return {
    id: String(row.id),
    ticketNo: String(row.ticket_no),
    tenantId: row.tenant_id ? String(row.tenant_id) : null,
    tenantName: row.tenants ? relationString(row.tenants, "name") : null,
    tenantSlug: row.tenants ? relationString(row.tenants, "slug") : null,
    createdBy,
    creatorName: creator?.fullName ?? null,
    creatorEmail: creator?.email ?? null,
    category: asCategory(row.category),
    priority: asPriority(row.priority),
    status: asStatus(row.status),
    subject: String(row.subject),
    description: String(row.description),
    lastReplyAt: String(row.last_reply_at),
    createdAt: String(row.created_at),
  };
}

export async function listOrgSupportTickets(
  tenantId: string,
): Promise<{ tickets: SupportTicketRow[]; tableReady: boolean }> {
  const sb = await createSessionServerClient();
  const { data, error } = await sb
    .from("support_tickets")
    .select(
      "id, ticket_no, tenant_id, created_by, category, priority, status, subject, description, last_reply_at, created_at",
    )
    .eq("tenant_id", tenantId)
    .order("last_reply_at", { ascending: false })
    .limit(100);

  if (error) {
    if (isMissingTableError(error)) return { tickets: [], tableReady: false };
    console.error("[help] listOrgSupportTickets failed:", error.message);
    return { tickets: [], tableReady: true };
  }

  const rows = (data ?? []) as Array<Record<string, unknown>>;
  const profiles = await resolveProfiles(
    sb,
    rows.map((r) => String(r.created_by)),
  );
  return { tickets: rows.map((row) => mapRow(row, profiles)), tableReady: true };
}

export async function listPersonalSupportTickets(
  userId: string,
): Promise<{ tickets: SupportTicketRow[]; tableReady: boolean }> {
  const sb = await createSessionServerClient();
  const { data, error } = await sb
    .from("support_tickets")
    .select(
      "id, ticket_no, tenant_id, created_by, category, priority, status, subject, description, last_reply_at, created_at",
    )
    .is("tenant_id", null)
    .eq("created_by", userId)
    .order("last_reply_at", { ascending: false })
    .limit(100);

  if (error) {
    if (isMissingTableError(error)) return { tickets: [], tableReady: false };
    console.error("[help] listPersonalSupportTickets failed:", error.message);
    return { tickets: [], tableReady: true };
  }

  const rows = (data ?? []) as Array<Record<string, unknown>>;
  const profiles = await resolveProfiles(
    sb,
    rows.map((r) => String(r.created_by)),
  );
  return { tickets: rows.map((row) => mapRow(row, profiles)), tableReady: true };
}

export async function listAdminSupportTickets(filters?: {
  status?: string;
  priority?: string;
  q?: string;
}): Promise<{ tickets: SupportTicketRow[]; tableReady: boolean }> {
  const sb = await createSessionServerClient();
  let query = sb
    .from("support_tickets")
    .select(
      "id, ticket_no, tenant_id, created_by, category, priority, status, subject, description, last_reply_at, created_at, tenants(name, slug)",
    )
    .order("last_reply_at", { ascending: false })
    .limit(100);

  if (
    filters?.status &&
    filters.status !== "all" &&
    (SUPPORT_STATUSES as readonly string[]).includes(filters.status)
  ) {
    query = query.eq("status", filters.status);
  }
  if (
    filters?.priority &&
    filters.priority !== "all" &&
    (SUPPORT_PRIORITIES as readonly string[]).includes(filters.priority)
  ) {
    query = query.eq("priority", filters.priority);
  }
  const q = filters?.q?.trim() ?? "";
  if (q) {
    const pattern = searchPattern(q);
    if (pattern) {
      query = query.or(`ticket_no.ilike.${pattern},subject.ilike.${pattern}`);
    }
  }

  const { data, error } = await query;
  if (error) {
    if (isMissingTableError(error)) return { tickets: [], tableReady: false };
    console.error("[admin] listAdminSupportTickets failed:", error.message);
    return { tickets: [], tableReady: true };
  }

  const rows = (data ?? []) as Array<Record<string, unknown>>;
  const profiles = await resolveProfiles(
    sb,
    rows.map((r) => String(r.created_by)),
  );
  return { tickets: rows.map((row) => mapRow(row, profiles)), tableReady: true };
}
