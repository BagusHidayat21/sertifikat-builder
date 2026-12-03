import { AppShell } from "@/components/app/AppShell";
import { getMyOrganizations, requireOrganization, requireViewer } from "@/lib/auth/session";

/**
 * Frame of an organization. Pages check access again themselves (requireOrganization is cached
 * per request), because a layout is not re-rendered on every client navigation.
 */
export default async function OrganizationLayout({ children, params }: LayoutProps<"/org/[org]">) {
  const { org } = await params;
  const viewer = await requireViewer(`/org/${org}`);
  const organization = await requireOrganization(org);
  const organizations = await getMyOrganizations();

  return (
    <AppShell viewer={viewer} organization={organization} organizations={organizations}>
      {children}
    </AppShell>
  );
}
