import { describe, expect, it } from "vitest";
import { currentAppNavItem, isAppNavActive, orgHref, switchOrgHref } from "./nav";

describe("orgHref", () => {
  it("builds the organization's addresses", () => {
    expect(orgHref("ubig")).toBe("/org/ubig");
    expect(orgHref("ubig", "akun")).toBe("/org/ubig/akun");
  });
});

describe("isAppNavActive", () => {
  it("marks the overview only on itself and a section on its sub-pages", () => {
    expect(isAppNavActive("/org/ubig", "ubig", "")).toBe(true);
    expect(isAppNavActive("/org/ubig/template", "ubig", "")).toBe(false);
    expect(isAppNavActive("/org/ubig/template/123", "ubig", "template")).toBe(true);
    expect(isAppNavActive("/org/ubig/templates", "ubig", "template")).toBe(false);
  });
});

describe("currentAppNavItem", () => {
  it("names the section being viewed", () => {
    expect(currentAppNavItem("/org/ubig/tim", "ubig").label).toBe("app.nav.team");
  });

  it("names the account page", () => {
    expect(currentAppNavItem("/org/ubig/akun", "ubig").label).toBe("app.account.title");
  });

  it("falls back to the overview", () => {
    expect(currentAppNavItem("/org/ubig", "ubig").label).toBe("app.nav.overview");
  });
});

describe("switchOrgHref", () => {
  it("keeps the section and drops record ids", () => {
    expect(switchOrgHref("/org/a/template/123", "a", "b")).toBe("/org/b/template");
  });

  it("keeps the account page", () => {
    expect(switchOrgHref("/org/a/akun", "a", "b")).toBe("/org/b/akun");
  });

  it("opens the overview for an unknown section or another address", () => {
    expect(switchOrgHref("/org/a/unknown", "a", "b")).toBe("/org/b");
    expect(switchOrgHref("/dashboard", "a", "b")).toBe("/org/b");
  });
});
