import { z } from "zod";

const urlString = z
  .string()
  .trim()
  .refine(
    (value) => {
      try {
        const parsed = new URL(value);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
      } catch {
        return false;
      }
    },
    { message: "must be a valid http(s) URL" },
  );

const requiredSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: urlString,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().trim().min(1, "is required"),
  SUPABASE_SERVICE_ROLE_KEY: z.string().trim().min(1, "is required"),
});

export interface EnvValidationResult {
  ok: boolean;
  /** Blocking configuration problems (variable names + reason only; never prints secret values). */
  errors: string[];
  /** Non-blocking warnings (e.g. optional SMTP or internal API secret misconfiguration). */
  warnings: string[];
}

/**
 * Validates server runtime environment variables without ever leaking secret values in messages.
 */
export function validateServerEnv(
  env: Record<string, string | undefined> = process.env,
): EnvValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const parsedRequired = requiredSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
    SUPABASE_SERVICE_ROLE_KEY: env.SUPABASE_SERVICE_ROLE_KEY ?? "",
  });

  if (!parsedRequired.success) {
    for (const issue of parsedRequired.error.issues) {
      const key = String(issue.path[0] ?? "ENV");
      errors.push(`${key}: ${issue.message}`);
    }
  }

  if (env.NEXT_PUBLIC_APP_URL) {
    if (!urlString.safeParse(env.NEXT_PUBLIC_APP_URL).success) {
      errors.push("NEXT_PUBLIC_APP_URL: must be a valid http(s) URL");
    }
  } else {
    warnings.push("NEXT_PUBLIC_APP_URL is not set (falling back to default app URL).");
  }

  if (env.INTERNAL_API_SECRET && env.INTERNAL_API_SECRET.trim().length < 32) {
    errors.push("INTERNAL_API_SECRET: must be at least 32 characters long");
  }

  const smtpPortRaw = env.SMTP_PORT?.trim();
  if (smtpPortRaw) {
    const port = Number(smtpPortRaw);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      errors.push("SMTP_PORT: must be an integer between 1 and 65535");
    }
  }

  const smtpFields = [env.SMTP_HOST, env.SMTP_USER, env.SMTP_PASS];
  const smtpCount = smtpFields.filter((v) => Boolean(v?.trim())).length;
  const etherealEnabled = env.ETHEREAL === "true";
  if (smtpCount > 0 && smtpCount < smtpFields.length) {
    warnings.push(
      "SMTP configuration is partial: set SMTP_HOST, SMTP_USER, and SMTP_PASS together for email delivery.",
    );
  } else if (smtpCount === 0 && !etherealEnabled) {
    warnings.push(
      "SMTP is not configured (email sending endpoints will fail until SMTP_* is set).",
    );
  }

  if (env.MIDTRANS_CLIENT_KEY?.trim() && !env.MIDTRANS_SERVER_KEY?.trim()) {
    warnings.push(
      "Midtrans configuration is partial: set MIDTRANS_SERVER_KEY alongside MIDTRANS_CLIENT_KEY.",
    );
  }

  const paypalMode = env.PAYPAL_MODE?.trim().toLowerCase();
  if (paypalMode && paypalMode !== "sandbox" && paypalMode !== "live") {
    errors.push("PAYPAL_MODE: must be 'sandbox' or 'live'");
  }
  const paypalFields = [env.PAYPAL_CLIENT_ID, env.PAYPAL_CLIENT_SECRET];
  const paypalCount = paypalFields.filter((v) => Boolean(v?.trim())).length;
  if (paypalCount > 0 && paypalCount < paypalFields.length) {
    warnings.push(
      "PayPal configuration is partial: set PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET together.",
    );
  }

  return { ok: errors.length === 0, errors, warnings };
}

/**
 * Runs environment validation once on Node.js server startup.
 * Skipped during `next build` static analysis and unit tests; fails fast in production when
 * required environment variables are missing or malformed.
 */
export function assertServerEnvOnStartup(
  env: Record<string, string | undefined> = process.env,
): void {
  if (env.NEXT_PHASE === "phase-production-build" || env.NODE_ENV === "test" || env.VITEST) {
    return;
  }

  const result = validateServerEnv(env);
  for (const warning of result.warnings) {
    console.warn(`[env] ${warning}`);
  }

  if (!result.ok) {
    const summary = `[env] Invalid server environment configuration:\n - ${result.errors.join("\n - ")}`;
    if (env.NODE_ENV === "production") {
      throw new Error(summary);
    }
    console.error(summary);
  }
}
