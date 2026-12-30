"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getViewer, organizationForAction, platformViewerForAction } from "@/lib/auth/session";
import { createSessionServerClient } from "@/lib/supabase/server";
import {
  SUPPORT_CATEGORIES,
  SUPPORT_PRIORITIES,
  SUPPORT_STATUSES,
  type SupportTicketMessageRow,
} from "./types";

function isMissingTable(error: { code?: string } | null): boolean {
  return error?.code === "42P01" || error?.code === "PGRST205";
}

function isPersonalColumnNotReady(error: { code?: string; message?: string } | null): boolean {
  return error?.code === "23502";
}

export type SupportActionResult =
  | { ok: true; ticketId?: string; ticketNo?: string }
  | { ok: false; error: "forbidden" | "invalid" | "not_ready" | "failed" };

const createSchema = z.object({
  slug: z.string().min(1).max(80).optional(),
  category: z.enum(SUPPORT_CATEGORIES),
  priority: z.enum(SUPPORT_PRIORITIES).default("normal"),
  subject: z.string().trim().min(3).max(160),
  description: z.string().trim().min(5).max(4000),
});

const listMessagesSchema = z.object({
  mode: z.enum(["customer", "support"]).default("support"),
  slug: z.string().min(1).max(80).optional(),
  ticketId: z.uuid(),
});

const replySchema = z.object({
  slug: z.string().min(1).max(80).optional(),
  ticketId: z.uuid(),
  body: z.string().trim().min(1).max(4000),
});

const orgStatusSchema = z.object({
  slug: z.string().min(1).max(80).optional(),
  ticketId: z.uuid(),
  status: z.enum(["open", "closed"]),
});

const adminReplySchema = z.object({
  ticketId: z.uuid(),
  body: z.string().trim().min(1).max(4000),
});

const adminUpdateSchema = z.object({
  ticketId: z.uuid(),
  status: z.enum(SUPPORT_STATUSES).optional(),
  priority: z.enum(SUPPORT_PRIORITIES).optional(),
});

export async function createSupportTicketAction(
  input: z.infer<typeof createSchema>,
): Promise<SupportActionResult> {
  const parsed = createSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };

  const viewer = await getViewer();
  if (!viewer) return { ok: false, error: "forbidden" };

  const organization = parsed.data.slug ? await organizationForAction(parsed.data.slug) : null;
  if (parsed.data.slug && !organization) return { ok: false, error: "forbidden" };

  const sb = await createSessionServerClient();
  const { data, error } = await sb
    .from("support_tickets")
    .insert({
      tenant_id: organization ? organization.id : null,
      created_by: viewer.id,
      category: parsed.data.category,
      priority: parsed.data.priority,
      status: "open",
      subject: parsed.data.subject,
      description: parsed.data.description,
    })
    .select("id, ticket_no")
    .single();

  if (error) {
    if (isMissingTable(error) || isPersonalColumnNotReady(error)) {
      return { ok: false, error: "not_ready" };
    }
    console.error("[help] createSupportTicketAction failed:", error.message);
    return { ok: false, error: "failed" };
  }

  revalidatePath(organization ? `/org/${organization.slug}/help` : "/help");
  revalidatePath("/admin/support");
  return {
    ok: true,
    ticketId: String(data.id),
    ticketNo: String(data.ticket_no),
  };
}

export async function listTicketMessagesAction(
  input: z.infer<typeof listMessagesSchema>,
): Promise<
  | { ok: true; messages: SupportTicketMessageRow[] }
  | { ok: false; error: "forbidden" | "invalid" | "not_ready" | "failed" }
> {
  const parsed = listMessagesSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };

  if (parsed.data.mode === "support") {
    const admin = await platformViewerForAction("manage_support");
    if (!admin) return { ok: false, error: "forbidden" };
  } else if (parsed.data.slug) {
    const organization = await organizationForAction(parsed.data.slug);
    if (!organization) return { ok: false, error: "forbidden" };
  } else {
    const viewer = await getViewer();
    if (!viewer) return { ok: false, error: "forbidden" };
  }

  const sb = await createSessionServerClient();
  const { data, error } = await sb
    .from("support_ticket_messages")
    .select("id, ticket_id, sender_id, sender_kind, body, created_at")
    .eq("ticket_id", parsed.data.ticketId)
    .order("created_at", { ascending: true });

  if (error) {
    if (isMissingTable(error)) return { ok: false, error: "not_ready" };
    console.error("[help] listTicketMessagesAction failed:", error.message);
    return { ok: false, error: "failed" };
  }

  const rows = data ?? [];
  const senderIds = [...new Set(rows.map((r) => String(r.sender_id)))];
  const names = new Map<string, string | null>();
  if (senderIds.length > 0) {
    const { data: profiles } = await sb
      .from("profiles")
      .select("id, full_name, email")
      .in("id", senderIds);
    for (const p of profiles ?? []) {
      names.set(String(p.id), (p.full_name as string | null) || (p.email as string | null) || null);
    }
  }

  return {
    ok: true,
    messages: rows.map((row) => ({
      id: String(row.id),
      ticketId: String(row.ticket_id),
      senderId: String(row.sender_id),
      senderName: names.get(String(row.sender_id)) ?? null,
      senderKind: row.sender_kind === "support" ? "support" : "customer",
      body: String(row.body),
      createdAt: String(row.created_at),
    })),
  };
}

export async function replySupportTicketAction(
  input: z.infer<typeof replySchema>,
): Promise<SupportActionResult> {
  const parsed = replySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };

  const viewer = await getViewer();
  if (!viewer) return { ok: false, error: "forbidden" };

  const organization = parsed.data.slug ? await organizationForAction(parsed.data.slug) : null;
  if (parsed.data.slug && !organization) return { ok: false, error: "forbidden" };

  const sb = await createSessionServerClient();
  const { error } = await sb.from("support_ticket_messages").insert({
    ticket_id: parsed.data.ticketId,
    sender_id: viewer.id,
    sender_kind: "customer",
    body: parsed.data.body,
  });

  if (error) {
    if (isMissingTable(error)) return { ok: false, error: "not_ready" };
    console.error("[help] replySupportTicketAction failed:", error.message);
    return { ok: false, error: "failed" };
  }

  revalidatePath(organization ? `/org/${organization.slug}/help` : "/help");
  revalidatePath("/admin/support");
  return { ok: true };
}

export async function updateOrgTicketStatusAction(
  input: z.infer<typeof orgStatusSchema>,
): Promise<SupportActionResult> {
  const parsed = orgStatusSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };

  const viewer = await getViewer();
  if (!viewer) return { ok: false, error: "forbidden" };

  const organization = parsed.data.slug ? await organizationForAction(parsed.data.slug) : null;
  if (parsed.data.slug && !organization) return { ok: false, error: "forbidden" };

  const sb = await createSessionServerClient();
  const baseQuery = sb
    .from("support_tickets")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.ticketId);
  const { error } = organization
    ? await baseQuery.eq("tenant_id", organization.id)
    : await baseQuery.is("tenant_id", null).eq("created_by", viewer.id);

  if (error) {
    if (isMissingTable(error)) return { ok: false, error: "not_ready" };
    console.error("[help] updateOrgTicketStatusAction failed:", error.message);
    return { ok: false, error: "failed" };
  }

  revalidatePath(organization ? `/org/${organization.slug}/help` : "/help");
  revalidatePath("/admin/support");
  return { ok: true };
}

export async function adminReplySupportTicketAction(
  input: z.infer<typeof adminReplySchema>,
): Promise<SupportActionResult> {
  const parsed = adminReplySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };

  const viewer = await platformViewerForAction("manage_support");
  if (!viewer) return { ok: false, error: "forbidden" };

  const sb = await createSessionServerClient();
  const { error } = await sb.from("support_ticket_messages").insert({
    ticket_id: parsed.data.ticketId,
    sender_id: viewer.id,
    sender_kind: "support",
    body: parsed.data.body,
  });

  if (error) {
    if (isMissingTable(error)) return { ok: false, error: "not_ready" };
    console.error("[admin] adminReplySupportTicketAction failed:", error.message);
    return { ok: false, error: "failed" };
  }

  revalidatePath("/admin/support");
  return { ok: true };
}

export async function adminUpdateSupportTicketAction(
  input: z.infer<typeof adminUpdateSchema>,
): Promise<SupportActionResult> {
  const parsed = adminUpdateSchema.safeParse(input);
  if (!parsed.success || (!parsed.data.status && !parsed.data.priority)) {
    return { ok: false, error: "invalid" };
  }

  const viewer = await platformViewerForAction("manage_support");
  if (!viewer) return { ok: false, error: "forbidden" };

  const patch: Record<string, string> = {};
  if (parsed.data.status) patch.status = parsed.data.status;
  if (parsed.data.priority) patch.priority = parsed.data.priority;

  const sb = await createSessionServerClient();
  const { error } = await sb.from("support_tickets").update(patch).eq("id", parsed.data.ticketId);

  if (error) {
    if (isMissingTable(error)) return { ok: false, error: "not_ready" };
    console.error("[admin] adminUpdateSupportTicketAction failed:", error.message);
    return { ok: false, error: "failed" };
  }

  revalidatePath("/admin/support");
  return { ok: true };
}
