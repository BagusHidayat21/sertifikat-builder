import { describe, expect, it } from "vitest";
import { headerNav, isNavItemActive, type NavItem } from "./nav";

const item = (href: string, alsoActiveOn?: string[]) =>
  ({ href, label: "site.nav.faq", alsoActiveOn }) as NavItem;

describe("isNavItemActive", () => {
  it("matches the page and pages below it", () => {
    expect(isNavItemActive(item("/faq"), "/faq")).toBe(true);
    expect(isNavItemActive(item("/faq"), "/faq/akun")).toBe(true);
    expect(isNavItemActive(item("/faq"), "/faqs")).toBe(false);
    expect(isNavItemActive(item("/faq"), "/")).toBe(false);
  });

  it("matches the extra paths", () => {
    expect(isNavItemActive(item("/search", ["/verify"]), "/verify/LPC/2026/01")).toBe(true);
  });

  it("never marks a link to a section as current", () => {
    expect(isNavItemActive(item("/#how-it-works"), "/")).toBe(false);
  });

  it("marks only one header item on each guest page", () => {
    for (const path of ["/search", "/verify/X-1", "/faq", "/about"]) {
      expect(headerNav.filter((nav) => isNavItemActive(nav, path))).toHaveLength(1);
    }
  });
});
