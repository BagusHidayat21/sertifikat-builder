import { describe, expect, it } from "vitest";
import { canPlatform, canTenant, normalizePlatformRole, toTenantRole } from "./permissions";

describe("2-layer RBAC permissions", () => {
  it("normalizes platform roles strictly", () => {
    expect(normalizePlatformRole("admin_certify")).toBe("admin_certify");
    expect(normalizePlatformRole(" BILLING_CERTIFY ")).toBe("billing_certify");
    expect(normalizePlatformRole("owner")).toBeNull();
    expect(normalizePlatformRole(null)).toBeNull();
  });

  it("maps legacy org roles to canonical tenant roles", () => {
    expect(toTenantRole("owner")).toBe("admin_tenant");
    expect(toTenantRole("manager")).toBe("team_tenant");
    expect(toTenantRole("staff")).toBe("team_tenant");
    expect(toTenantRole("user")).toBe("user");
    expect(toTenantRole("admin_tenant")).toBe("admin_tenant");
    expect(toTenantRole("unknown")).toBeNull();
  });

  it("enforces platform capability matrix", () => {
    expect(canPlatform("admin_certify", "manage_staff")).toBe(true);
    expect(canPlatform("admin_certify", "manage_pricing")).toBe(true);
    expect(canPlatform("billing_certify", "adjust_wallet")).toBe(true);
    expect(canPlatform("billing_certify", "manage_pricing")).toBe(false);
    expect(canPlatform("billing_certify", "manage_staff")).toBe(false);
    expect(canPlatform("team_certify", "view_diagnostics")).toBe(true);
    expect(canPlatform("team_certify", "adjust_wallet")).toBe(false);
    expect(canPlatform("support_certify", "view_audit_logs")).toBe(true);
    expect(canPlatform("support_certify", "suspend_tenant")).toBe(false);
    expect(canPlatform(null, "view_all_tenants")).toBe(false);
  });

  it("enforces tenant capability matrix", () => {
    expect(canTenant("owner", "manage_org")).toBe(true);
    expect(canTenant("owner", "manage_billing")).toBe(true);
    expect(canTenant("owner", "delete_certificates")).toBe(true);
    expect(canTenant("staff", "issue_certificates")).toBe(true);
    expect(canTenant("staff", "view_wallet")).toBe(true);
    expect(canTenant("staff", "manage_billing")).toBe(false);
    expect(canTenant("staff", "delete_certificates")).toBe(false);
    expect(canTenant("user", "view_own_certificates")).toBe(true);
    expect(canTenant("user", "issue_certificates")).toBe(false);
    expect(canTenant("user", "view_wallet")).toBe(false);
    expect(canTenant(null, "view_own_certificates")).toBe(false);
  });
});
