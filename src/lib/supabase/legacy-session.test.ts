import { describe, expect, it } from "vitest";
import { findLegacySession, legacyAuthKeys } from "./legacy-session";

function storage(entries: Record<string, string>) {
  const keys = Object.keys(entries);
  return {
    length: keys.length,
    key: (i: number) => keys[i] ?? null,
    getItem: (key: string) => entries[key] ?? null,
  };
}

describe("findLegacySession", () => {
  it("reads the tokens the old client stored", () => {
    const found = findLegacySession(
      storage({
        "ecert-theme": "dark",
        "sb-abc-auth-token": JSON.stringify({ access_token: "a", refresh_token: "r", user: {} }),
      }),
    );
    expect(found).toEqual({ key: "sb-abc-auth-token", accessToken: "a", refreshToken: "r" });
  });

  it("understands the older currentSession wrapper", () => {
    const found = findLegacySession(
      storage({
        "sb-abc-auth-token": JSON.stringify({
          currentSession: { access_token: "a", refresh_token: "r" },
        }),
      }),
    );
    expect(found?.refreshToken).toBe("r");
  });

  it("ignores the code verifier, broken JSON and sessions without a refresh token", () => {
    expect(
      findLegacySession(
        storage({
          "sb-abc-auth-token-code-verifier": '"xyz"',
          "sb-def-auth-token": "{not json",
          "sb-ghi-auth-token": JSON.stringify({ access_token: "a" }),
        }),
      ),
    ).toBeNull();
  });
});

describe("legacyAuthKeys", () => {
  it("lists only sb-* keys", () => {
    expect(
      legacyAuthKeys(
        storage({
          "sb-abc-auth-token": "{}",
          "sb-abc-auth-token-code-verifier": '"x"',
          "ecert-language": "id",
        }),
      ),
    ).toEqual(["sb-abc-auth-token", "sb-abc-auth-token-code-verifier"]);
  });
});
