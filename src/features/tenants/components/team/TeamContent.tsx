import { AppPageHeader } from "@/components/app/AppPageHeader";
import { getLanguage, getT } from "@/contexts/language/server";
import { hasOrgRole, type Organization, type Viewer } from "@/lib/auth/session-types";
import { formatDateTime, localeForLanguage } from "@/lib/i18n/format";
import { getUserTimeZone } from "@/lib/i18n/server";
import { getSiteUrl } from "@/lib/utils/site-url";
import { getInviteOverview, getTeam, getTeamActivity } from "../../server";
import { InviteButton } from "./InviteControls";
import type { TeamActivityEntry, TeamInviteItem, TeamMemberItem } from "./RoleChip";
import { TeamWorkspace } from "./TeamWorkspace";

function daysUntil(iso: string | null): number | null {
  if (!iso) return null;
  return Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000));
}

/** /org/[org]/team: team directory, invites, role matrix, and audit timeline. */
export async function TeamContent({
  organization,
  viewer,
}: {
  organization: Organization;
  viewer: Viewer;
}) {
  const [t, language, timeZone] = await Promise.all([getT(), getLanguage(), getUserTimeZone()]);
  const canManage = hasOrgRole(organization.role, ["owner", "manager"]);
  const [team, inviteOverview, activityRows] = await Promise.all([
    getTeam(organization.id),
    canManage
      ? getInviteOverview(organization.id)
      : Promise.resolve({ active: [], inactiveCount: 0 }),
    canManage ? getTeamActivity(organization.id) : Promise.resolve([]),
  ]);
  const origin = getSiteUrl();
  const date = new Intl.DateTimeFormat(localeForLanguage(language), {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone,
  });

  const members: TeamMemberItem[] = team.map((member) => {
    const isSelf = member.userId === viewer.id;
    const name =
      member.name ??
      member.email?.split("@")[0] ??
      (isSelf ? viewer.name : t("app.team.unnamed"));
    const canChangeRole =
      member.role !== "owner" &&
      (organization.role === "owner" ||
        (organization.role === "manager" && (member.role === "staff" || isSelf)));
    const canShowControls = member.role !== "owner" && (canChangeRole || isSelf);
    return {
      memberId: member.memberId,
      userId: member.userId,
      name,
      email: member.email ?? (isSelf ? viewer.email : null) ?? "–",
      avatarUrl: member.avatarUrl ?? (isSelf ? viewer.avatarUrl : null),
      role: member.role,
      active: member.active,
      joinedAt: member.joinedAt,
      joinedLabel: date.format(new Date(member.joinedAt)),
      isSelf,
      canChangeRole,
      canShowControls,
    };
  });

  const invites: TeamInviteItem[] = inviteOverview.active.map((invite) => ({
    id: invite.id,
    url: `${origin}/invite/${invite.token}`,
    tokenPreview: `${invite.token.slice(0, 6)}••••${invite.token.slice(-4)}`,
    role: invite.role,
    createdLabel: date.format(new Date(invite.createdAt)),
    expiresLabel: invite.expiresAt ? date.format(new Date(invite.expiresAt)) : null,
    remainingDays: daysUntil(invite.expiresAt),
  }));

  const activities: TeamActivityEntry[] = activityRows.map((entry) => ({
    id: entry.id,
    action: entry.action,
    actorName: entry.actorName,
    actorRole: entry.actorRole,
    metadata: entry.metadata,
    createdLabel: formatDateTime(entry.createdAt, { language, timeZone }),
  }));

  return (
    <>
      <AppPageHeader
        title={t("app.nav.team")}
        actions={canManage ? <InviteButton slug={organization.slug} origin={origin} /> : undefined}
      />
      <TeamWorkspace
        slug={organization.slug}
        origin={origin}
        viewerRole={organization.role}
        canManage={canManage}
        members={members}
        invites={invites}
        inactiveInviteCount={inviteOverview.inactiveCount}
        activities={activities}
      />
    </>
  );
}
