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
    expect(destinationAfterSignIn("user", "/invite/abc")).toBe("/invite/abc");
  });

  it("ignores an unsafe next path", () => {
    expect(destinationAfterSignIn("owner", "https://evil.example")).toBe("/tenants");
  });

  it("sends dashboard roles to the dashboard and others to their profile", () => {
    expect(destinationAfterSignIn("owner", null)).toBe("/tenants");
    expect(destinationAfterSignIn("manager", null)).toBe("/tenants");
    expect(destinationAfterSignIn("staff", null)).toBe("/tenants");
    expect(destinationAfterSignIn("user", null)).toBe("/profile");
    expect(destinationAfterSignIn(null, null)).toBe("/profile");
  });
});

describe("authHref", () => {
  it("adds an encoded next parameter", () => {
    expect(authHref("/masuk", "/invite/a b")).toBe("/masuk?next=%2Finvite%2Fa%20b");
  });

  it("leaves it out when next is missing or unsafe", () => {
    expect(authHref("/daftar")).toBe("/daftar");
    expect(authHref("/daftar", "//evil.example")).toBe("/daftar");
  });
});
