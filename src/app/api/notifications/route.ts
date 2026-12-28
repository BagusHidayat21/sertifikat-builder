import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin, requireUser } from "@/lib/auth/server-auth";
import { checkRateLimit } from "@/lib/security/rate-limit";

const patchSchema = z.object({
  id: z.uuid().optional(),
  markAll: z.boolean().optional(),
});

/**
 * GET /api/notifications
 * Returns the signed-in user's latest 20 in-app notifications and unread count.
 */
export async function GET(request: NextRequest) {
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;

  const rl = checkRateLimit(`notif-get:${auth.ctx.user.id}`, 60, 60_000);
  if (!rl.ok) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
    );
  }

  try {
    const admin = getSupabaseAdmin();
    const [{ data: items, error: listErr }, { count: unreadCount, error: countErr }] =
      await Promise.all([
        admin
          .from("notifications")
          .select("id, tenant_id, type, title, body, action_url, read_at, created_at")
          .eq("user_id", auth.ctx.user.id)
          .order("created_at", { ascending: false })
          .limit(20),
        admin
          .from("notifications")
          .select("id", { count: "exact", head: true })
          .eq("user_id", auth.ctx.user.id)
          .is("read_at", null),
      ]);

    if (listErr || countErr) {
      console.error("[notifications] GET failed:", listErr?.message || countErr?.message);
      return NextResponse.json({ error: "Failed to load notifications" }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      items: items ?? [],
      unreadCount: unreadCount ?? 0,
    });
  } catch (err) {
    console.error("[notifications] GET unexpected error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

/**
 * PATCH /api/notifications  { id?: uuid, markAll?: boolean }
 * Marks one or all of the signed-in user's notifications as read.
 */
export async function PATCH(request: NextRequest) {
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;

  const rl = checkRateLimit(`notif-patch:${auth.ctx.user.id}`, 60, 60_000);
  if (!rl.ok) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
    );
  }

  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || (!parsed.data.id && !parsed.data.markAll)) {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  try {
    const admin = getSupabaseAdmin();
    const query = admin
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("user_id", auth.ctx.user.id)
      .is("read_at", null);

    const { error } = parsed.data.markAll
      ? await query
      : await query.eq("id", parsed.data.id as string);

    if (error) {
      console.error("[notifications] PATCH failed:", error.message);
      return NextResponse.json({ error: "Failed to update notifications" }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[notifications] PATCH unexpected error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
