import "server-only";

/**
 * Server-side auth guards for API routes (src/app/api/**).
 *
 * API routes identify a caller only through `Authorization: Bearer <access_token>` (sent by
 * `authFetch`). The session cookies (ADR 0007) are deliberately NOT accepted here: a cookie is
 * sent by the browser on its own, which would open these routes to cross-site requests. Pages and
 * Server Actions use src/lib/auth/session.ts instead. Every route handler must call one of the
 * guards below first.
 *
 * Never import this file from client code: it reads SUPABASE_SERVICE_ROLE_KEY.
 */
import { NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { normalizeRole, type AppRole } from "@/features/auth/roles";
import { normalizePlatformRole, type PlatformRole } from "./permissions";

let admin: SupabaseClient | null = null;

/**
 * True when the key cannot bypass RLS: a publishable key, or a legacy JWT whose role is not
 * service_role. Such a key makes every role lookup come back empty, so routes would answer 403.
 */
function isNotServiceKey(key: string): boolean {
  if (key.startsWith("sb_publishable_")) return true;
  if (key === process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return true;
  const payload = key.startsWith("eyJ") ? key.split(".")[1] : undefined;
  if (!payload) return false;
  try {
    const claims: unknown = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return (claims as { role?: unknown }).role !== "service_role";
  } catch {
    return false;
  }
}

/** Service-role client (bypasses RLS). Server only. No fallback to the anon key. */
export function getSupabaseAdmin(): SupabaseClient {
  if (!admin) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error("Server misconfigured: Supabase admin env missing");
    if (isNotServiceKey(key)) {
      throw new Error(
        "Server misconfigured: SUPABASE_SERVICE_ROLE_KEY is a publishable/anon key, not the secret (service_role) key",
      );
    }
    admin = createClient(url, key, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
  }
  return admin;
}

export type AuthContext = {
  user: User;
  email: string;
  role: AppRole;
  platformRole: PlatformRole | null;
};
export type AuthResult = { ok: true; ctx: AuthContext } | { ok: false; response: NextResponse };

let misconfigLogged = false;

function deny(status: 401 | 403 | 404 | 503, error: string): { ok: false; response: NextResponse } {
  return { ok: false, response: NextResponse.json({ error }, { status }) };
}

/**
 * Loads the caller's profile, creating the default one when it is missing. The database trigger
 * on auth.users normally creates it at sign-up; this covers accounts that predate the trigger
 * or a trigger that failed. A new profile is always role "user" and never reads the role from
 * anything the client sent.
 */
async function loadProfile(
  sb: SupabaseClient,
  user: User,
): Promise<{ role: unknown; platform_role: unknown; is_active: boolean } | null> {
  const read = () =>
    sb.from("profiles").select("role, platform_role, is_active").eq("id", user.id).maybeSingle();

  const { data, error } = await read();
  if (error) {
    console.error("[auth] profile lookup failed:", error.message);
    return null;
  }
  if (data) return data;

  const meta = (user.user_metadata ?? {}) as { full_name?: unknown; name?: unknown };
  const name = [meta.full_name, meta.name].find(
    (v): v is string => typeof v === "string" && !!v.trim(),
  );
  const email = (user.email ?? "").toLowerCase().trim();
  const { error: insertError } = await sb
    .from("profiles")
    .upsert(
      { id: user.id, email, full_name: (name ?? email.split("@")[0]).trim().slice(0, 100) },
      { onConflict: "id", ignoreDuplicates: true },
    );
  if (insertError) {
    console.error("[auth] profile create failed:", insertError.message);
    return null;
  }
  const { data: created } = await read();
  return created;
}

/**
 * Validates `Authorization: Bearer <supabase access token>` and loads the global role from
 * `profiles`, keyed by the account id (never by an email the client could influence).
 * Disabled accounts (`profiles.is_active = false`) are refused.
 */
export async function requireUser(req: Request): Promise<AuthResult> {
  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) return deny(401, "Unauthorized");

  let sb: SupabaseClient;
  try {
    sb = getSupabaseAdmin();
  } catch (err) {
    // Missing env var: report once with an actionable hint instead of a stack trace per request.
    if (!misconfigLogged) {
      misconfigLogged = true;
      console.error(
        `[auth] ${err instanceof Error ? err.message : err}. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY ` +
          "(in .env.development.local for `pnpm dev`). API routes answer 503 until then.",
      );
    }
    return deny(503, "Server misconfigured");
  }
  const { data, error } = await sb.auth.getUser(token);
  if (error || !data.user?.email) return deny(401, "Unauthorized");

  const email = data.user.email.toLowerCase().trim();
  const profile = await loadProfile(sb, data.user);
  if (!profile) return deny(503, "Profile unavailable");
  if (!profile.is_active) return deny(403, "Account disabled");

  const role = normalizeRole(profile.role) ?? "user";
  const platformRole = normalizePlatformRole(profile.platform_role);
  return { ok: true, ctx: { user: data.user, email, role, platformRole } };
}

/** Logged in AND global role is one of `allowed`. */
export async function requireRole(req: Request, allowed: AppRole[]): Promise<AuthResult> {
  const auth = await requireUser(req);
  if (!auth.ok) return auth;
  if (!allowed.includes(auth.ctx.role)) return deny(403, "Forbidden");
  return auth;
}

/**
 * Caller must own the tenant, or be an active member with one of `allowed` roles.
 * This is the real security boundary: the global `owner` role can be obtained
 * through the demo subscription, tenant membership cannot.
 */
export async function requireTenantAccess(
  req: Request,
  tenantId: string | null | undefined,
  allowed: string[] = ["owner", "manager", "staff"],
): Promise<AuthResult> {
  const auth = await requireUser(req);
  if (!auth.ok) return auth;
  return checkTenantAccess(auth.ctx, tenantId, allowed);
}

/**
 * Same check as requireTenantAccess for a caller that is already authenticated.
 * Use it when the tenant id must first be read from the database: call requireUser
 * first (so anonymous callers cannot probe for objects), then this.
 */
export async function checkTenantAccess(
  ctx: AuthContext,
  tenantId: string | null | undefined,
  allowed: string[] = ["owner", "manager", "staff"],
): Promise<AuthResult> {
  const auth: AuthResult = { ok: true, ctx };
  if (!tenantId) return deny(403, "Forbidden");

  const sb = getSupabaseAdmin();
  const { data: tenant } = await sb
    .from("tenants")
    .select("owner_user_id")
    .eq("id", tenantId)
    .maybeSingle();
  if (!tenant) return deny(404, "Tenant not found");
  if (tenant.owner_user_id === auth.ctx.user.id) return auth;

  const { data: m } = await sb
    .from("tenant_members")
    .select("role")
    .eq("tenant_id", tenantId)
    .eq("user_id", auth.ctx.user.id)
    .eq("status", "active")
    .maybeSingle();
  if (!m || !allowed.includes(String(m.role).toLowerCase())) return deny(403, "Forbidden");
  return auth;
}

/** For maintenance scripts: header `x-internal-secret` must equal INTERNAL_API_SECRET (>= 32 chars). */
export function hasInternalSecret(req: Request): boolean {
  const expected = process.env.INTERNAL_API_SECRET ?? "";
  const got = req.headers.get("x-internal-secret") ?? "";
  if (expected.length < 32 || got.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(got), Buffer.from(expected));
}

/** Returns a 403 response when the internal secret is missing/wrong, otherwise null. */
export function internalOnly(req: Request): NextResponse | null {
  return hasInternalSecret(req) ? null : NextResponse.json({ error: "Forbidden" }, { status: 403 });
}
