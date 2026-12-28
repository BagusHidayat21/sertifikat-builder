import type { Organization, Viewer } from "@/lib/auth/session-types";
import { CreateOrganizationPanel } from "./CreateOrganizationPanel";
import { IssuerAccessCard, type RecentCertificateSummary } from "./IssuerAccessCard";

interface OrganizationPickerProps {
  viewer: Viewer;
  organizations: Organization[];
  certificateCount?: number;
  recentCertificates?: RecentCertificateSummary[];
}

/**
 * /dashboard. Without organizations, an owner creates their first organization; everyone else
 * (and anyone returning to their personal dashboard via `?semua=1` or the workspace switcher)
 * sees the unified Personal Dashboard Hub (organizations, certificates, join by invite, verify).
 */
export async function OrganizationPicker({
  viewer,
  organizations,
  certificateCount,
  recentCertificates,
}: OrganizationPickerProps) {
  if (organizations.length === 0 && viewer.role === "owner") {
    return <CreateOrganizationPanel first />;
  }

  return (
    <IssuerAccessCard
      name={viewer.name}
      email={viewer.email}
      emailConfirmed={viewer.emailConfirmed}
      organizations={organizations}
      canCreate={viewer.role === "owner" || viewer.emailConfirmed}
      certificateCount={certificateCount}
      recentCertificates={recentCertificates}
    />
  );
}
