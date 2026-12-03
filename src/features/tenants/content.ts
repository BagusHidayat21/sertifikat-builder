import type { TranslationKey } from "@/contexts/language/translations/id";

/** Kinds of organization offered when one is created (stored in tenants.tenant_type). */
export const organizationTypes = [
  { value: "school", label: "app.org.type.school" },
  { value: "company", label: "app.org.type.company" },
  { value: "organization", label: "app.org.type.organization" },
  { value: "personal", label: "app.org.type.personal" },
  { value: "other", label: "app.org.type.other" },
] as const satisfies readonly { value: string; label: TranslationKey }[];

export type OrganizationType = (typeof organizationTypes)[number]["value"];

/** What each role may do, for the team page. */
export const teamRoles = [
  { id: "owner", body: "app.team.roleInfo.owner" },
  { id: "manager", body: "app.team.roleInfo.manager" },
  { id: "staff", body: "app.team.roleInfo.staff" },
] as const satisfies readonly { id: string; body: TranslationKey }[];
