import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auditRequestMeta, writeAuditLog } from "@/lib/audit/server";
import { getSupabaseAdmin, requireUser } from "@/lib/auth/server-auth";
import { createSessionServerClient } from "@/lib/supabase/server";
import { getSiteUrl } from "@/lib/utils/site-url";

const INVITE_DAYS = 7;

const bodySchema = z.object({
  slug: z.string().min(1).max(120),
  role: z.enum(["manager", "staff"]),
  email: z.email().max(254),
});

/**
 * POST /api/tenants/invites/send-email  { slug, role, email }
 *
 * Creates a 7-day tenant invite and triggers Supabase Auth's inviteUserByEmail
 * (which renders the `invite-user.html` GoTrue template) redirecting back to
 * `/auth/callback?next=/invite/<token>`.
 *
 * Only active owners or managers of the organization may call this route.
 * If the address already has an account, the invite link is still returned so
 * the caller can share it directly.
 */
export async function POST(request: NextRequest) {
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;

  try {
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    const email = parsed.data.email.trim().toLowerCase();
    const sb = await createSessionServerClient();

    const { data: tenant } = await sb
      .from("tenants")
      .select("id, slug")
      .eq("slug", parsed.data.slug)
      .maybeSingle();
    if (!tenant) {
      return NextResponse.json({ error: "Organization not found" }, { status: 404 });
    }

    const { data: membership } = await sb
      .from("tenant_members")
      .select("role, status")
      .eq("tenant_id", tenant.id)
      .eq("user_id", auth.ctx.user.id)
      .maybeSingle();

    const role = String(membership?.role ?? "").toLowerCase();
    const status = String(membership?.status ?? "active").toLowerCase();
    if (status !== "active" || (role !== "owner" && role !== "manager")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const token = randomBytes(24).toString("base64url");
    const { data: insertedInvite, error: insertError } = await sb
      .from("tenant_invites")
      .insert({
        tenant_id: tenant.id,
        token,
        role: parsed.data.role,
        status: "pending",
        expires_at: new Date(Date.now() + INVITE_DAYS * 86_400_000).toISOString(),
        invited_by_user_id: auth.ctx.user.id,
        created_by_user_id: auth.ctx.user.id,
      })
      .select("id")
      .single();
    if (insertError || !insertedInvite) {
      console.error("[invites/send-email] insert failed:", insertError?.message);
      return NextResponse.json({ error: "Failed to create invite" }, { status: 500 });
    }

    const origin = getSiteUrl();
    const redirectTo = `${origin}/auth/callback?next=${encodeURIComponent(`/invite/${token}`)}`;

    const admin = getSupabaseAdmin();
    const { error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
      redirectTo,
    });

    const reqMeta = auditRequestMeta(request);
    await writeAuditLog(admin, {
      tenantId: tenant.id,
      actorUserId: auth.ctx.user.id,
      actorRole: role,
      action: "tenant_invite.created",
      resourceType: "tenant_invite",
      // Store the row UUID, never the secret bearer invite token.
      resourceId: insertedInvite.id,
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
      metadata: {
        target_role: parsed.data.role,
        emailed: !inviteError,
      },
    });

    if (inviteError) {
      const msg = inviteError.message.toLowerCase();
      if (msg.includes("already") && (msg.includes("registered") || msg.includes("exists"))) {
        return NextResponse.json({ ok: true, token, emailed: false, alreadyRegistered: true });
      }
      console.error("[invites/send-email] inviteUserByEmail failed:", inviteError.message);
      // Do not leak raw upstream error messages to the client.
      return NextResponse.json({
        ok: true,
        token,
        emailed: false,
        alreadyRegistered: false,
      });
    }

    return NextResponse.json({ ok: true, token, emailed: true, alreadyRegistered: false });
  } catch (err) {
    console.error("[invites/send-email] unexpected error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
