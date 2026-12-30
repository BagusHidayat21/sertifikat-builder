"use server";

import { randomBytes } from "node:crypto";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getViewer, organizationForAction } from "@/lib/auth/session";
import { createSessionServerClient } from "@/lib/supabase/server";
import {
  cleanupUnusedTenantFiles,
  replacedBucketStoragePaths,
} from "@/lib/supabase/storage-cleanup";
import { organizationTypes } from "./content";

export type CreateOrganizationState = {
  error?: "forbidden" | "email_unconfirmed" | "org_limit" | "name" | "failed";
  name?: string;
};

const createSchema = z.object({
  name: z.string().trim().min(2).max(100),
  type: z.enum(organizationTypes.map((type) => type.value) as [string, ...string[]]),
  currency: z.enum(["IDR", "USD", "EUR", "SGD", "GBP"]).default("IDR"),
});

/**
 * Creates a Free Tier organization via the `create_organization` RPC (email confirmed required,
 * capped at 3 orgs per regular account, uncapped for global owners) and auto-grants the 1x
 * 10-certificate welcome bonus on the user's first organization.
 */
export async function createOrganization(
  _previous: CreateOrganizationState,
  formData: FormData,
): Promise<CreateOrganizationState> {
  const viewer = await getViewer();
  if (!viewer) redirect("/login?next=/dashboard/new");

  const parsed = createSchema.safeParse({
    name: formData.get("name"),
    type: formData.get("type"),
    currency: formData.get("currency") || "IDR",
  });
  if (!parsed.success) return { error: "name", name: String(formData.get("name") ?? "") };

  const sb = await createSessionServerClient();
  const { data, error } = await sb.rpc("create_organization", {
    p_name: parsed.data.name,
    p_type: parsed.data.type,
    p_currency: parsed.data.currency,
  });

  if (error) {
    const msg = error.message ?? "";
    if (msg.includes("EMAIL_NOT_CONFIRMED")) {
      return { error: "email_unconfirmed", name: parsed.data.name };
    }
    if (msg.includes("ORG_LIMIT_REACHED")) {
      return { error: "org_limit", name: parsed.data.name };
    }
    console.error("[tenants] create_organization failed:", msg);
    return { error: "failed", name: parsed.data.name };
  }

  const row = (Array.isArray(data) ? data[0] : data) as { slug?: string } | undefined;
  if (!row?.slug) return { error: "failed", name: parsed.data.name };
  redirect(`/org/${row.slug}`);
}

// ─── Team ────────────────────────────────────────────────────────────────────

const INVITE_DAYS = 7;
const inviteDaysSchema = z
  .union([z.literal(1), z.literal(3), z.literal(7), z.literal(30)])
  .catch(INVITE_DAYS);

/**
 * A new invite link for `role` (manager or staff, never owner), valid for `expiresDays`
 * (1, 3, 7, or 30 days; default 7). Owners and managers only; RLS enforces the same.
 */
export async function createInvite(
  slug: string,
  role: unknown,
  expiresDays: unknown = INVITE_DAYS,
): Promise<{ ok: boolean; token?: string }> {
  const organization = await organizationForAction(slug, ["owner", "manager"]);
  const parsedRole = z.enum(["manager", "staff"]).safeParse(role);
  const viewer = await getViewer();
  if (!organization || !parsedRole.success || !viewer) return { ok: false };

  const validDays = inviteDaysSchema.parse(expiresDays);
  const token = randomBytes(24).toString("base64url");
  const sb = await createSessionServerClient();
  const { error } = await sb.from("tenant_invites").insert({
    tenant_id: organization.id,
    token,
    role: parsedRole.data,
    status: "pending",
    expires_at: new Date(Date.now() + validDays * 86_400_000).toISOString(),
    invited_by_user_id: viewer.id,
    created_by_user_id: viewer.id,
  });
  if (error) {
    console.error("[tenants] invite failed:", error.message);
    return { ok: false };
  }
  refresh();
  return { ok: true, token };
}

/** Revokes every active/pending invite link belonging to the organization. */
export async function revokeAllInvites(
  slug: string,
): Promise<{ ok: boolean; revoked: number }> {
  const organization = await organizationForAction(slug, ["owner", "manager"]);
  if (!organization) return { ok: false, revoked: 0 };

  const sb = await createSessionServerClient();
  const { data, error } = await sb
    .from("tenant_invites")
    .update({ status: "revoked" })
    .eq("tenant_id", organization.id)
    .in("status", ["pending", "active"])
    .select("id");

  if (error) {
    console.error("[tenants] revoke all invites failed:", error.message);
    return { ok: false, revoked: 0 };
  }
  refresh();
  return { ok: true, revoked: data?.length ?? 0 };
}

/** Stops an invite link from working. */
export async function revokeInvite(slug: string, inviteId: string): Promise<{ ok: boolean }> {
  const organization = await organizationForAction(slug, ["owner", "manager"]);
  const id = z.uuid().safeParse(inviteId);
  if (!organization || !id.success) return { ok: false };
  const sb = await createSessionServerClient();
  const { error } = await sb
    .from("tenant_invites")
    .update({ status: "revoked" })
    .eq("id", id.data)
    .eq("tenant_id", organization.id);
  if (error) console.error("[tenants] revoke failed:", error.message);
  else refresh();
  return { ok: !error };
}

/** Permanently deletes revoked or expired invite links of the organization. */
export async function pruneInactiveInvites(
  slug: string,
): Promise<{ ok: boolean; deleted: number }> {
  const organization = await organizationForAction(slug, ["owner", "manager"]);
  if (!organization) return { ok: false, deleted: 0 };

  const sb = await createSessionServerClient();
  const nowIso = new Date().toISOString();
  const { data, error } = await sb
    .from("tenant_invites")
    .delete()
    .eq("tenant_id", organization.id)
    .or(`status.eq.revoked,expires_at.lte.${nowIso}`)
    .select("id");

  if (error) {
    console.error("[tenants] prune invites failed:", error.message);
    return { ok: false, deleted: 0 };
  }
  refresh();
  return { ok: true, deleted: data?.length ?? 0 };
}

/** One member row of the tenant, or null (also when it belongs to another tenant). */
async function memberRow(tenantId: string, memberId: string) {
  const sb = await createSessionServerClient();
  const { data } = await sb
    .from("tenant_members")
    .select("id, user_id, role")
    .eq("id", memberId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  return data as { id: string; user_id: string; role: string } | null;
}

/**
 * Makes a member manager or staff. The owner's own row cannot be changed here.
 * A manager may promote staff or demote themself, but cannot demote another manager.
 * Immutable audit logging is recorded atomically by the `tenant_members_audit_change` trigger.
 */
export async function changeMemberRole(
  slug: string,
  memberId: string,
  role: unknown,
): Promise<{ ok: boolean }> {
  const [organization, viewer] = await Promise.all([
    organizationForAction(slug, ["owner", "manager"]),
    getViewer(),
  ]);
  const id = z.uuid().safeParse(memberId);
  const parsedRole = z.enum(["manager", "staff"]).safeParse(role);
  if (!organization || !viewer || !id.success || !parsedRole.success) return { ok: false };

  const member = await memberRow(organization.id, id.data);
  if (!member || member.role === "owner") return { ok: false };
  if (
    organization.role === "manager" &&
    member.role === "manager" &&
    member.user_id !== viewer.id
  ) {
    return { ok: false };
  }

  const sb = await createSessionServerClient();
  const { error } = await sb
    .from("tenant_members")
    .update({ role: parsedRole.data })
    .eq("id", id.data)
    .eq("tenant_id", organization.id);
  if (error) {
    console.error("[tenants] role change failed:", error.message);
    return { ok: false };
  }

  refresh();
  return { ok: true };
}

/**
 * Removes someone from the team, or lets a non-owner member (manager or staff) leave themself.
 * - `owner` may remove any `manager` or `staff` (never `owner`).
 * - `manager` may remove `staff` or leave themself (cannot remove another `manager` or `owner`).
 * - `staff` may only leave themself.
 * Optionally revokes all active invite links so a removed member cannot rejoin via an old link.
 * Immutable audit logging is recorded atomically by the `tenant_members_audit_change` trigger.
 */
export async function removeMember(
  slug: string,
  memberId: string,
  options?: { revokeInvites?: boolean },
): Promise<{ ok: boolean; revokedInvites: number }> {
  const [organization, viewer] = await Promise.all([
    organizationForAction(slug, ["owner", "manager", "staff"]),
    getViewer(),
  ]);
  const id = z.uuid().safeParse(memberId);
  if (!organization || !viewer || !id.success) return { ok: false, revokedInvites: 0 };

  const member = await memberRow(organization.id, id.data);
  if (!member || member.role === "owner") return { ok: false, revokedInvites: 0 };

  const isSelf = member.user_id === viewer.id;
  if (!isSelf) {
    const canKick =
      organization.role === "owner" || (organization.role === "manager" && member.role === "staff");
    if (!canKick) return { ok: false, revokedInvites: 0 };
  }

  const sb = await createSessionServerClient();
  const { error } = await sb
    .from("tenant_members")
    .delete()
    .eq("id", id.data)
    .eq("tenant_id", organization.id);
  if (error) {
    console.error("[tenants] remove failed:", error.message);
    return { ok: false, revokedInvites: 0 };
  }

  let revokedInvites = 0;
  if (!isSelf && options?.revokeInvites && ["owner", "manager"].includes(organization.role)) {
    const { data: revoked, error: revokeError } = await sb
      .from("tenant_invites")
      .update({ status: "revoked" })
      .eq("tenant_id", organization.id)
      .in("status", ["pending", "active"])
      .select("id");
    if (revokeError) {
      console.error("[tenants] revoke invites after removal failed:", revokeError.message);
    } else {
      revokedInvites = revoked?.length ?? 0;
    }
  }

  refresh();
  return { ok: true, revokedInvites };
}

// ─── Settings ────────────────────────────────────────────────────────────────

export type SaveOrganizationState = {
  ok?: boolean;
  error?: "forbidden" | "codeTaken" | "failed";
  invalid?: ("name" | "code" | "description" | "logo")[];
};

const settingsSchema = z.object({
  name: z.string().trim().min(2).max(100),
  code: z
    .string()
    .trim()
    .transform((value) => value.toUpperCase())
    .pipe(z.string().regex(/^[A-Z0-9]{2,10}$/)),
  type: z.enum(organizationTypes.map((type) => type.value) as [string, ...string[]]),
  description: z
    .string()
    .trim()
    .max(500)
    .transform((value) => value || null),
  logo: z.string().trim().max(2048),
});

/** Logos must be files in this project's `tenants` bucket, uploaded by the settings form. */
function isOwnLogoUrl(url: string): boolean {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base) return false;
  try {
    const parsed = new URL(url);
    return (
      parsed.origin === new URL(base).origin &&
      parsed.pathname.startsWith("/storage/v1/object/public/tenants/") &&
      !parsed.pathname.includes("..")
    );
  } catch {
    return false;
  }
}

/** Name, kind, description and logo of the organization. Owner only (RLS: tenants_update_owner). */
export async function saveOrganization(
  slug: string,
  _previous: SaveOrganizationState,
  formData: FormData,
): Promise<SaveOrganizationState> {
  const organization = await organizationForAction(slug, ["owner"]);
  if (!organization) return { error: "forbidden" };

  const parsed = settingsSchema.safeParse({
    name: formData.get("name") ?? "",
    code: formData.get("code") ?? "",
    type: formData.get("type") ?? "",
    description: formData.get("description") ?? "",
    logo: formData.get("logo") ?? "",
  });
  if (!parsed.success) {
    const fields = parsed.error.issues.map((issue) => issue.path[0]);
    return {
      invalid: [
        ...(fields.includes("name") || fields.includes("type") ? (["name"] as const) : []),
        ...(fields.includes("code") ? (["code"] as const) : []),
        ...(fields.includes("description") ? (["description"] as const) : []),
      ],
    };
  }
  const logo = parsed.data.logo;
  if (logo && !isOwnLogoUrl(logo)) return { invalid: ["logo"] };

  const sb = await createSessionServerClient();
  const { data: existing } = await sb
    .from("tenants")
    .select("logo_url")
    .eq("id", organization.id)
    .maybeSingle();

  const nextLogo = logo || null;
  const payload = {
    name: parsed.data.name,
    tenant_type: parsed.data.type,
    description: parsed.data.description,
    logo_url: nextLogo,
  };
  let { error } = await sb
    .from("tenants")
    .update({ ...payload, code: parsed.data.code })
    .eq("id", organization.id);
  // 42703 / PGRST204 = `tenants.code` migration has not been applied on this database yet.
  if (error?.code === "42703" || error?.code === "PGRST204") {
    ({ error } = await sb.from("tenants").update(payload).eq("id", organization.id));
  }
  if (error) {
    if (error.code === "23505") return { error: "codeTaken", invalid: ["code"] };
    console.error("[tenants] settings failed:", error.message);
    return { error: "failed" };
  }

  const replaced = replacedBucketStoragePaths("tenants", [existing?.logo_url], [nextLogo]);
  if (replaced.length > 0) {
    const cleanup = await cleanupUnusedTenantFiles(sb, replaced);
    if (cleanup.error) {
      console.error("[tenants] old logo cleanup failed:", cleanup.error);
    }
  }
  refresh();
  return { ok: true };
}
