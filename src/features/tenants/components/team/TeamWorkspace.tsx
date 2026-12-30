"use client";

import { History, Link2, ShieldCheck, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { useLanguage } from "@/contexts/language";
import type { OrgRole } from "@/lib/auth/session-types";
import { cn } from "@/lib/utils";
import { MemberDetailSheet } from "./MemberDetailSheet";
import type { TeamActivityEntry, TeamInviteItem, TeamMemberItem } from "./RoleChip";
import { TeamActivityTab } from "./TeamActivityTab";
import { TeamInvitesTab } from "./TeamInvitesTab";
import { TeamMembersTab } from "./TeamMembersTab";
import { TeamRolesTab } from "./TeamRolesTab";
import { TeamStatsStrip } from "./TeamStatsStrip";

interface TeamWorkspaceProps {
  slug: string;
  origin: string;
  viewerRole: OrgRole;
  canManage: boolean;
  members: TeamMemberItem[];
  invites: TeamInviteItem[];
  inactiveInviteCount: number;
  activities: TeamActivityEntry[];
}

type TabKey = "members" | "invites" | "roles" | "activity";

/**
 * Full-width Team Workspace: 4-card KPI summary strip + unified light-paper container
 * with underline tabs (Anggota / Undangan / Peran & Akses / Aktivitas).
 */
export function TeamWorkspace({
  slug,
  origin,
  viewerRole,
  canManage,
  members,
  invites,
  inactiveInviteCount,
  activities,
}: TeamWorkspaceProps) {
  const { t } = useLanguage();
  const [tab, setTab] = useState<TabKey>("members");
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);

  const counts = useMemo(() => {
    let managers = 0;
    let staff = 0;
    for (const m of members) {
      if (m.role === "owner" || m.role === "manager") managers++;
      else staff++;
    }
    return { managers, staff };
  }, [members]);

  const selectedMember = useMemo(
    () =>
      selectedMemberId
        ? (members.find((m) => m.memberId === selectedMemberId) ?? null)
        : null,
    [members, selectedMemberId],
  );

  const tabs: Array<{ key: TabKey; label: string; icon: typeof Users; count?: number }> = [
    { key: "members", label: t("app.team.members"), icon: Users, count: members.length },
    ...(canManage
      ? [{ key: "invites" as const, label: t("app.team.invites"), icon: Link2, count: invites.length }]
      : []),
    { key: "roles", label: t("app.team.tab.roles"), icon: ShieldCheck },
    ...(canManage
      ? [{ key: "activity" as const, label: t("app.team.tab.activity"), icon: History }]
      : []),
  ];

  return (
    <div className="space-y-4">
      <TeamStatsStrip
        totalMembers={members.length}
        managersCount={counts.managers}
        staffCount={counts.staff}
        activeInvitesCount={invites.length}
        canManage={canManage}
        viewerRole={viewerRole}
      />

      <section className="overflow-hidden rounded-2xl border border-line bg-paper">
        <div
          role="tablist"
          aria-label={t("app.nav.team")}
          className="flex flex-nowrap items-center gap-1 overflow-x-auto overflow-y-hidden border-b border-line px-3 sm:px-5"
        >
          {tabs.map(({ key, label, icon: Icon, count }) => {
            const active = tab === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(key)}
                className={cn(
                  "inline-flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3 py-3 text-sm font-medium transition-colors sm:px-4",
                  active
                    ? "border-brand-strong text-ink"
                    : "border-transparent text-ink-soft hover:border-line hover:text-ink",
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
                {count !== undefined && (
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[0.6875rem] font-semibold tabular-nums",
                      active ? "bg-brand/15 text-brand-strong" : "bg-surface text-ink-soft",
                    )}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div role="tabpanel">
          {tab === "members" && (
            <TeamMembersTab
              slug={slug}
              members={members}
              activeInviteCount={invites.length}
              onSelectMember={(member) => setSelectedMemberId(member.memberId)}
            />
          )}
          {tab === "invites" && canManage && (
            <TeamInvitesTab
              slug={slug}
              origin={origin}
              invites={invites}
              inactiveInviteCount={inactiveInviteCount}
            />
          )}
          {tab === "roles" && <TeamRolesTab viewerRole={viewerRole} />}
          {tab === "activity" && canManage && <TeamActivityTab activities={activities} />}
        </div>
      </section>

      <MemberDetailSheet
        member={selectedMember}
        slug={slug}
        activeInviteCount={invites.length}
        onOpenChange={(open) => !open && setSelectedMemberId(null)}
      />
    </div>
  );
}
