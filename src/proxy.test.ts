import { describe, expect, it } from "vitest";
import { hasSupabaseSessionCookie } from "./proxy";

describe("hasSupabaseSessionCookie", () => {
  it("detects single and chunked Supabase session cookies", () => {
    expect(hasSupabaseSessionCookie([{ name: "sb-certify-auth-token" }])).toBe(true);
    expect(
      hasSupabaseSessionCookie([
        { name: "ecert-language" },
        { name: "sb-certify-auth-token.0" },
        { name: "sb-certify-auth-token.1" },
      ]),
    ).toBe(true);
  });

  it("ignores PKCE code-verifier cookies and unrelated cookies", () => {
    expect(hasSupabaseSessionCookie([])).toBe(false);
    expect(
      hasSupabaseSessionCookie([
        { name: "ecert-language" },
        { name: "sb-certify-auth-token-code-verifier" },
        { name: "sb-certify-auth-token-user" },
      ]),
    ).toBe(false);
  });
});
