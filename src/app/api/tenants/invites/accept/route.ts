import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auditRequestMeta, writeAuditLog } from "@/lib/audit/server";
import { getSupabaseAdmin, requireUser } from "@/lib/auth/server-auth";

const bodySchema = z.object({ token: z.string().min(1).max(200) });

/**
 * POST /api/tenants/invites/accept  { token }
 *
 * Joins the logged-in user to the invite's tenant. Done server-side so the invite is
 * validated (status, expiry) and the granted role can never be "owner".
 */
export async function POST(request: NextRequest) {
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;

  try {
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }
    const supabase = getSupabaseAdmin();

    const { data: invite } = await supabase
      .from("tenant_invites")
      .select("tenant_id, role, status, expires_at")
      .eq("token", parsed.data.token)
      .maybeSingle();

    if (!invite || !["pending", "active"].includes(String(invite.status ?? "").toLowerCase())) {
      return NextResponse.json({ error: "Invite not found" }, { status: 404 });
    }
    if (invite.expires_at && new Date(invite.expires_at).getTime() < Date.now()) {
      return NextResponse.json({ error: "Invite expired" }, { status: 410 });
    }

    // The slug lets the page open the organization right away (/org/<slug>).
    const { data: tenant } = await supabase
      .from("tenants")
      .select("slug")
      .eq("id", invite.tenant_id)
      .maybeSingle();
    const joined = { ok: true, tenant_id: invite.tenant_id, slug: tenant?.slug ?? null };

    const { data: existing } = await supabase
      .from("tenant_members")
      .select("id")
      .eq("tenant_id", invite.tenant_id)
      .eq("user_id", auth.ctx.user.id)
      .maybeSingle();
    if (existing) return NextResponse.json(joined);

    // Invites can only grant manager/staff, never owner.
    const role = ["manager", "staff"].includes(String(invite.role)) ? invite.role : "staff";
    const { error } = await supabase.from("tenant_members").insert({
      tenant_id: invite.tenant_id,
      user_id: auth.ctx.user.id,
      role,
      status: "active",
    });
    if (error) {
      // Concurrent accept (e.g. React StrictMode double-mount or double-click) won the race.
      if (error.code === "23505") return NextResponse.json(joined);
      console.error("Accept invite failed:", error);
      return NextResponse.json({ error: "Failed to join tenant" }, { status: 500 });
    }

    const reqMeta = auditRequestMeta(request);
    await writeAuditLog(supabase, {
      tenantId: invite.tenant_id,
      actorUserId: auth.ctx.user.id,
      actorRole: role,
      action: "tenant_invite.accepted",
      resourceType: "tenant_member",
      resourceId: auth.ctx.user.id,
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
      metadata: { granted_role: role },
    });

    return NextResponse.json(joined);
  } catch (err) {
    console.error("Unexpected error accepting invite:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
