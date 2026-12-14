import { describe, expect, it } from "vitest";
import { validateServerEnv } from "./env";

const VALID_ENV: Record<string, string> = {
  NEXT_PUBLIC_SUPABASE_URL: "https://supabase.example.com",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key-value",
  SUPABASE_SERVICE_ROLE_KEY: "service-role-secret-value",
  NEXT_PUBLIC_APP_URL: "https://certify.example.com",
  INTERNAL_API_SECRET: "a".repeat(32),
  SMTP_HOST: "smtp.example.com",
  SMTP_PORT: "587",
  SMTP_USER: "mailer@example.com",
  SMTP_PASS: "smtp-password-secret",
};

describe("validateServerEnv", () => {
  it("passes with a complete valid environment and zero warnings", () => {
    const result = validateServerEnv(VALID_ENV);
    expect(result).toEqual({ ok: true, errors: [], warnings: [] });
  });

  it("reports missing required Supabase variables without leaking values", () => {
    const result = validateServerEnv({
      NEXT_PUBLIC_SUPABASE_URL: "not-a-url",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "",
      SUPABASE_SERVICE_ROLE_KEY: "",
    });
    expect(result.ok).toBe(false);
    expect(result.errors).toEqual(
      expect.arrayContaining([
        expect.stringContaining("NEXT_PUBLIC_SUPABASE_URL"),
        expect.stringContaining("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
        expect.stringContaining("SUPABASE_SERVICE_ROLE_KEY"),
      ]),
    );
  });

  it("rejects short INTERNAL_API_SECRET and invalid SMTP_PORT", () => {
    const result = validateServerEnv({
      ...VALID_ENV,
      INTERNAL_API_SECRET: "too-short-secret",
      SMTP_PORT: "99999",
    });
    expect(result.ok).toBe(false);
    expect(result.errors).toEqual(
      expect.arrayContaining([
        expect.stringContaining("INTERNAL_API_SECRET"),
        expect.stringContaining("SMTP_PORT"),
      ]),
    );
    expect(result.errors.join(" ")).not.toContain("too-short-secret");
  });

  it("warns on partial SMTP configuration without failing startup", () => {
    const result = validateServerEnv({
      ...VALID_ENV,
      SMTP_PASS: "",
    });
    expect(result.ok).toBe(true);
    expect(result.warnings.some((w) => w.includes("SMTP configuration is partial"))).toBe(true);
  });

  it("suppresses missing-SMTP warning when ETHEREAL=true", () => {
    const result = validateServerEnv({
      NEXT_PUBLIC_SUPABASE_URL: VALID_ENV.NEXT_PUBLIC_SUPABASE_URL,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: VALID_ENV.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      SUPABASE_SERVICE_ROLE_KEY: VALID_ENV.SUPABASE_SERVICE_ROLE_KEY,
      NEXT_PUBLIC_APP_URL: VALID_ENV.NEXT_PUBLIC_APP_URL,
      ETHEREAL: "true",
    });
    expect(result.ok).toBe(true);
    expect(result.warnings).toEqual([]);
  });
});
