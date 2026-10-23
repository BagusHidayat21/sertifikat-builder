import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin, requireUser } from "@/lib/auth/server-auth";

// Identity (id, email) and role come from the verified token / server-side records,
// never from the request body. Only cosmetic profile fields are accepted from the client.
const bodySchema = z.object({
  full_name: z.string().trim().max(100).nullish(),
  avatar_url: z.string().trim().max(2048).nullish(),
  auth_provider: z.enum(["email", "google", "github"]).nullish(),
});

const PRIVILEGED = new Set(["owner", "manager", "staff"]);

export async function POST(request: NextRequest) {
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;

  try {
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }
    const { full_name, avatar_url, auth_provider } = parsed.data;
    const { user, email } = auth.ctx;
    const supabase = getSupabaseAdmin();

    const { data: existingUser } = await supabase
      .from("users")
      .select("id, role")
      .eq("email", email)
      .maybeSingle();

    // auth.ctx.role = email_whitelist role, else users.role, else "user".
    // Never downgrade an existing privileged role to "user".
    const existingRole = String(existingUser?.role ?? "").toLowerCase();
    const finalRole =
      auth.ctx.role === "user" && PRIVILEGED.has(existingRole) ? existingRole : auth.ctx.role;

    const profile = {
      full_name: full_name ?? null,
      avatar_url: avatar_url ?? null,
      auth_provider: auth_provider ?? null,
      role: finalRole,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = existingUser
      ? await supabase.from("users").update(profile).eq("email", email).select().single()
      : await supabase
          .from("users")
          .insert({
            id: user.id,
            email,
            // Placeholder only: real credentials live in Supabase Auth, never in this table.
            password: "oauth_user_no_password",
            ...profile,
          })
          .select()
          .single();

    if (error) {
      console.error("Upsert user failed:", error);
      return NextResponse.json({ error: "Failed to save user" }, { status: 500 });
    }

    return NextResponse.json({ success: true, data });
  } catch (err) {
    console.error("Unexpected error during user upsert:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
