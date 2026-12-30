import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AccountFrame } from "@/components/app/AccountFrame";
import { PersonalShell } from "@/components/app/PersonalShell";
import { orgHref } from "@/components/app/nav";
import { getT } from "@/contexts/language/server";
import type { RecentCertificateSummary } from "@/features/tenants/components/workspace/IssuerAccessCard";
import { OrganizationPicker } from "@/features/tenants/components/workspace/OrganizationPicker";
import { listMyCertificates } from "@/features/verification/server";
import { getMyOrganizations, requireViewer } from "@/lib/auth/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("app.dashboard.metaTitle") };
}

/**
 * Where signing in lands.
 * - One organization (without ?semua=1): straight into it.
 * - Zero organizations + owner: create the first organization (plain AccountFrame).
 * - Zero organizations + plain user with confirmed email & certificates (without ?semua=1):
 *   straight to /my-certificates.
 * - Otherwise (0-org personal hub, multi-org hub, or ?semua=1 from the workspace switcher):
 *   PersonalShell with unified Personal <-> Organization workspace switcher and Personal Hub.
 */
export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const viewer = await requireViewer("/dashboard");
  const organizations = await getMyOrganizations();
  const { semua } = await searchParams;
  if (organizations.length === 1 && !semua) redirect(orgHref(organizations[0].slug));

  const isFirstOwnerSetup = organizations.length === 0 && viewer.role === "owner";
  if (isFirstOwnerSetup) {
    return (
      <AccountFrame viewer={viewer}>
        <OrganizationPicker viewer={viewer} organizations={organizations} />
      </AccountFrame>
    );
  }

  let certificateCount = 0;
  let recentCertificates: RecentCertificateSummary[] = [];

  if (viewer.emailConfirmed) {
    const result = await listMyCertificates();
    if (!result.error) {
      certificateCount = result.items.length;
      if (organizations.length === 0 && !semua && certificateCount > 0) {
        redirect("/my-certificates");
      }
      recentCertificates = result.items.slice(0, 3).map((cert) => ({
        id: cert.id,
        certificateNo: cert.certificate_no,
        checkNumber: cert.check_number ?? null,
        title: cert.category || cert.template_name || cert.certificate_no,
        tenantName: cert.tenant_name,
        issueDate: cert.issue_date,
        expiredDate: cert.expired_date,
      }));
    }
  }

  const t = await getT();
  return (
    <PersonalShell viewer={viewer} organizations={organizations} title={t("app.personal.home")}>
      <OrganizationPicker
        viewer={viewer}
        organizations={organizations}
        certificateCount={certificateCount}
        recentCertificates={recentCertificates}
      />
    </PersonalShell>
  );
}
