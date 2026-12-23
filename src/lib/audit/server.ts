import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

export interface AuditLogInput {
  tenantId?: string | null;
  actorUserId?: string | null;
  actorRole?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  metadata?: Record<string, unknown>;
}

/**
 * Extracts best-effort request metadata (client IP + truncated User-Agent) for audit entries.
 */
export function auditRequestMeta(request: Request): {
  ipAddress: string | null;
  userAgent: string | null;
} {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded ? forwarded.split(",")[0]?.trim() || null : request.headers.get("x-real-ip");
  const ua = request.headers.get("user-agent")?.slice(0, 300) ?? null;
  return { ipAddress: ip || null, userAgent: ua };
}

/**
 * Appends an immutable entry to `public.audit_logs` using a service-role Supabase client.
 * Best-effort: never throws so an audit write hiccup cannot break the caller's primary action.
 */
export async function writeAuditLog(admin: SupabaseClient, entry: AuditLogInput): Promise<void> {
  try {
    const { error } = await admin.from("audit_logs").insert({
      tenant_id: entry.tenantId ?? null,
      actor_user_id: entry.actorUserId ?? null,
      actor_role: entry.actorRole ?? null,
      action: entry.action,
      resource_type: entry.resourceType,
      resource_id: entry.resourceId ?? null,
      ip_address: entry.ipAddress ?? null,
      user_agent: entry.userAgent ?? null,
      metadata: entry.metadata ?? {},
    });
    if (error) {
      console.error("[audit] failed to record audit log:", error.message);
    }
  } catch (err) {
    console.error("[audit] unexpected error:", err);
  }
}
