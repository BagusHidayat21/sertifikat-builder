import { Link2, ShieldCheck } from "lucide-react";
import { AppPageHeader } from "@/components/app/AppPageHeader";
import { Panel } from "@/components/app/Panel";
import { UserAvatar } from "@/components/app/UserAvatar";
import { getLanguage, getT } from "@/contexts/language/server";
import { hasOrgRole, type Organization, type Viewer } from "@/lib/auth/session-types";
import { localeForLanguage } from "@/lib/i18n/format";
import { getUserTimeZone } from "@/lib/i18n/server";
import { getSiteUrl } from "@/lib/utils/site-url";
import { getInviteOverview, getTeam } from "../../server";
import { teamRoles } from "../../content";
import {
  CopyInviteButton,
  InviteButton,
  PruneInvitesButton,
  RevokeInviteButton,
} from "./InviteControls";
import { MemberControls } from "./MemberControls";

/** /org/[org]/tim: who works in the organization, their roles, and open invite links. */
export async function TeamContent({
  organization,
  viewer,
}: {
  organization: Organization;
  viewer: Viewer;
}) {
  const [t, language, timeZone] = await Promise.all([getT(), getLanguage(), getUserTimeZone()]);
  const canManage = hasOrgRole(organization.role, ["owner", "manager"]);
  const [team, inviteOverview] = await Promise.all([
    getTeam(organization.id),
    canManage
      ? getInviteOverview(organization.id)
      : Promise.resolve({ active: [], inactiveCount: 0 }),
  ]);
  const invites = inviteOverview.active;
  const inactiveInviteCount = inviteOverview.inactiveCount;
  const origin = getSiteUrl();
  const date = new Intl.DateTimeFormat(localeForLanguage(language), {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone,
  });

  return (
    <>
      <AppPageHeader
        title={t("app.nav.team")}
        description={t("app.team.lead", { org: organization.name })}
        actions={canManage ? <InviteButton slug={organization.slug} origin={origin} /> : undefined}
      />

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_22.5rem]">
        <div className="min-w-0 space-y-5">
          <Panel
            id="team-members"
            title={t("app.team.members")}
            description={t("app.team.membersCount", { count: team.length })}
            flush
          >
            <ul className="divide-y divide-line border-t border-line">
              {team.map((member) => {
                const isSelf = member.userId === viewer.id;
                const name =
                  member.name ??
                  member.email?.split("@")[0] ??
                  (isSelf ? viewer.name : t("app.team.unnamed"));
                return (
                  <li key={member.memberId} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                    <UserAvatar
                      name={name}
                      avatarUrl={member.avatarUrl ?? (isSelf ? viewer.avatarUrl : null)}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 truncate font-semibold text-ink">
                        <span className="truncate">{name}</span>
                        {isSelf && (
                          <span className="shrink-0 rounded-full bg-brand/10 px-2 py-0.5 text-xs font-semibold text-brand-strong">
                            {t("app.team.you")}
                          </span>
                        )}
                        {!member.active && (
                          <span className="shrink-0 rounded-full border border-line px-2 py-0.5 text-xs font-medium text-ink-soft">
                            {t("app.team.inactive")}
                          </span>
                        )}
                      </p>
                      <p className="truncate text-sm text-ink-soft">
                        {member.email ?? (isSelf ? viewer.email : null) ?? "–"} ·{" "}
                        {t("app.team.since", { date: date.format(new Date(member.joinedAt)) })}
                      </p>
                    </div>
                    <span className="hidden shrink-0 rounded-full border border-line px-2.5 py-0.5 text-xs font-medium text-ink-soft sm:inline">
                      {t(`app.role.${member.role}`)}
                    </span>
                    {(() => {
                      if (member.role === "owner") {
                        return <span className="size-8 shrink-0" aria-hidden="true" />;
                      }
                      const canChangeRole =
                        organization.role === "owner" ||
                        (organization.role === "manager" && (member.role === "staff" || isSelf));
                      const canShowControls = canChangeRole || isSelf;
                      if (!canShowControls) {
                        return <span className="size-8 shrink-0" aria-hidden="true" />;
                      }
                      return (
                        <MemberControls
                          slug={organization.slug}
                          memberId={member.memberId}
                          name={name}
                          role={member.role}
                          isSelf={isSelf}
                          canChangeRole={canChangeRole}
                          activeInviteCount={invites.length}
                        />
                      );
                    })()}
                  </li>
                );
              })}
            </ul>
          </Panel>

          {canManage && (
            <Panel
              id="team-invites"
              title={t("app.team.invites")}
              description={t("app.team.invitesLead")}
              flush
            >
              {invites.length === 0 ? (
                <div className="flex items-center gap-3 border-t border-line px-4 py-4 text-sm text-ink-soft sm:px-5">
                  <Link2 className="size-4 shrink-0" aria-hidden="true" />
                  {t("app.team.noInvites")}
                </div>
              ) : (
                <ul className="divide-y divide-line border-t border-line">
                  {invites.map((invite) => (
                    <li
                      key={invite.id}
                      className="flex flex-wrap items-center gap-3 px-4 py-3 sm:flex-nowrap sm:px-5"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-ink">
                          {t("app.team.inviteFor", { role: t(`app.role.${invite.role}`) })}
                        </p>
                        <p className="truncate text-sm text-ink-soft">
                          {invite.expiresAt
                            ? t("app.team.expires", {
                                date: date.format(new Date(invite.expiresAt)),
                              })
                            : t("app.team.noExpiry")}
                        </p>
                      </div>
                      <CopyInviteButton url={`${origin}/invite/${invite.token}`} />
                      <RevokeInviteButton slug={organization.slug} inviteId={invite.id} />
                    </li>
                  ))}
                </ul>
              )}
              {inactiveInviteCount > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-surface/50 px-5 py-2.5 text-sm">
                  <p className="text-ink-soft">
                    {t("app.team.inactiveSummary", { count: inactiveInviteCount })}
                  </p>
                  <PruneInvitesButton slug={organization.slug} />
                </div>
              )}
            </Panel>
          )}
        </div>

        <Panel id="team-roles" title={t("app.team.rolesTitle")}>
          <ul className="space-y-4">
            {teamRoles.map((role) => (
              <li key={role.id} className="flex gap-3">
                <span
                  aria-hidden="true"
                  className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand/10 text-brand-strong"
                >
                  <ShieldCheck className="size-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-ink">{t(`app.role.${role.id}`)}</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-ink-soft">{t(role.body)}</p>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}
