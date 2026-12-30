import { describe, expect, it } from "vitest";
import { hasSupabaseSessionCookie } from "./proxy";

describe("hasSupabaseSessionCookie", () => {
  it("detects single and chunked Supabase session cookies", () => {
    expect(hasSupabaseSessionCookie([{ name: "sb-certivo-auth-token" }])).toBe(true);
    expect(
      hasSupabaseSessionCookie([
        { name: "ecert-language" },
        { name: "sb-certivo-auth-token.0" },
        { name: "sb-certivo-auth-token.1" },
      ]),
    ).toBe(true);
  });

  it("ignores PKCE code-verifier cookies and unrelated cookies", () => {
    expect(hasSupabaseSessionCookie([])).toBe(false);
    expect(
      hasSupabaseSessionCookie([
        { name: "ecert-language" },
        { name: "sb-certivo-auth-token-code-verifier" },
        { name: "sb-certivo-auth-token-user" },
      ]),
    ).toBe(false);
  });
});
