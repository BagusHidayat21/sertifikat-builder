import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin, requireUser } from "@/lib/auth/server-auth";

// Sync the logged-in user's profile into email_whitelist after a successful login.
// The email comes from the verified token. `role` is never accepted from the client:
// new rows start as "user" and existing rows keep their role (changed only by admins/scripts).

const bodySchema = z.object({
  full_name: z.string().trim().max(100).nullish(),
});

export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.response;

  try {
    const parsed = bodySchema.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }
    const trimmedName = parsed.data.full_name ?? "";
    const { email } = auth.ctx;
    const adminClient = getSupabaseAdmin();
    const now = new Date().toISOString();

    const { data: existingRecord } = await adminClient
      .from("email_whitelist")
      .select("email")
      .eq("email", email)
      .maybeSingle();

    const { error } = existingRecord
      ? await adminClient
          .from("email_whitelist")
          .update({
            ...(trimmedName ? { full_name: trimmedName } : {}),
            is_verified: true,
            last_login_at: now,
            updated_at: now,
          })
          .eq("email", email)
      : await adminClient.from("email_whitelist").insert({
          email,
          full_name: trimmedName || email.split("@")[0],
          role: "user",
          is_verified: true,
          last_login_at: now,
          updated_at: now,
        });

    if (error) {
      console.error("email_whitelist sync failed:", error);
      return NextResponse.json({ error: "Failed to sync whitelist entry." }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Unexpected error in /api/email-whitelist/sync:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
