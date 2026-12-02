import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

// Registration endpoint: creates a Supabase Auth user (email + password) and nothing else.
// Password handling stays entirely inside Supabase Auth. The profile row (public.profiles, role
// "user") is created by a database trigger on auth.users, so this endpoint cannot leave an account
// without a profile and never touches role data.

const bodySchema = z.object({
  email: z.string().trim().toLowerCase().max(254).email(),
  password: z.string().min(8).max(128),
  full_name: z.string().trim().max(100).optional(),
});

function fail(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

// PUBLIC: anonymous visitors must be able to register. Input is validated with zod; no role is accepted.
export async function POST(req: NextRequest) {
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0];
    if (field === "password") {
      return fail("Password must be between 8 and 128 characters long", 400);
    }
    if (field === "email") return fail("Invalid email format", 400);
    return fail("Invalid request body", 400);
  }
  const { email, password, full_name } = parsed.data;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !anonKey) {
    console.error("Register: NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY missing");
    return fail("Server configuration error. Please contact support.", 500);
  }

  try {
    const authClient = createClient(supabaseUrl, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const siteUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "");
    const { data, error } = await authClient.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: full_name || email.split("@")[0] },
        // The confirmation link must come back to our callback page. The URL also has to be
        // listed under Authentication → URL Configuration → Redirect URLs.
        ...(siteUrl ? { emailRedirectTo: `${siteUrl}/auth/callback` } : {}),
      },
    });

    if (error) {
      // Details stay in the server log; the client gets a short, actionable message.
      console.error("Supabase signUp error:", {
        code: error.code,
        status: error.status,
        message: error.message,
      });
      const code = error.code ?? "";
      if (code === "user_already_exists" || /already registered/i.test(error.message)) {
        return fail("This email is already registered. Please login instead.", 409);
      }
      if (code === "weak_password") {
        return fail("Password is too weak. Use a longer password with mixed characters.", 400);
      }
      if (code === "over_email_send_rate_limit" || code === "over_request_rate_limit") {
        return fail("Too many attempts. Please try again in a few minutes.", 429);
      }
      if (code === "signup_disabled") {
        return fail("Registration is currently closed.", 403);
      }
      if (code === "email_address_invalid" || code === "validation_failed") {
        return fail("Invalid email format", 400);
      }
      if (code === "unexpected_failure" || error.status === 500) {
        // Typical cause: the confirmation email could not be sent (SMTP not configured).
        return fail("Could not send the confirmation email. Please try again later.", 502);
      }
      return fail("Registration failed.", 500);
    }

    if (!data.user) return fail("Registration failed.", 500);

    // `confirmed` is true when the server confirms accounts without an email (autoconfirm), so the
    // UI can say "log in now" instead of "check your email".
    return NextResponse.json({ success: true, confirmed: Boolean(data.user.email_confirmed_at) });
  } catch (err) {
    console.error("Unexpected error in /api/auth/register:", err);
    return fail("Internal server error", 500);
  }
}
