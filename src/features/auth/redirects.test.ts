import { describe, expect, it } from "vitest";
import { authHref, destinationAfterSignIn, safeNextPath } from "./redirects";

describe("safeNextPath", () => {
  it("keeps paths on this site", () => {
    expect(safeNextPath("/tenants")).toBe("/tenants");
    expect(safeNextPath("/invite/abc?x=1")).toBe("/invite/abc?x=1");
  });

  it.each([
    null,
    undefined,
    "",
    "tenants",
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "/\n/evil.example",
  ])("rejects %j", (value) => {
    expect(safeNextPath(value)).toBeNull();
  });
});

describe("destinationAfterSignIn", () => {
  it("prefers a safe next path", () => {
    expect(destinationAfterSignIn("/invite/abc")).toBe("/invite/abc");
  });

  it("ignores an unsafe next path", () => {
    expect(destinationAfterSignIn("https://evil.example")).toBe("/dashboard");
  });

  it("sends everyone else to the dashboard, which knows what to show them", () => {
    expect(destinationAfterSignIn(null)).toBe("/dashboard");
    expect(destinationAfterSignIn(undefined)).toBe("/dashboard");
  });
});

describe("authHref", () => {
  it("adds an encoded next parameter", () => {
    expect(authHref("/login", "/invite/a b")).toBe("/login?next=%2Finvite%2Fa%20b");
  });

  it("leaves it out when next is missing or unsafe", () => {
    expect(authHref("/register")).toBe("/register");
    expect(authHref("/register", "//evil.example")).toBe("/register");
  });
});
