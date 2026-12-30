"use client";

import { Link2, ShieldCheck, UserRound, Users } from "lucide-react";
import { useLanguage } from "@/contexts/language";
import type { OrgRole } from "@/lib/auth/session-types";

interface TeamStatsStripProps {
  totalMembers: number;
  managersCount: number;
  staffCount: number;
  activeInvitesCount: number;
  canManage: boolean;
  viewerRole: OrgRole;
}

/** Symmetrical 4-card KPI strip at the top of the Team workspace. */
export function TeamStatsStrip({
  totalMembers,
  managersCount,
  staffCount,
  activeInvitesCount,
  canManage,
  viewerRole,
}: TeamStatsStripProps) {
  const { t } = useLanguage();

  return (
    <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <div className="rounded-2xl border border-line bg-paper p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-xs font-medium text-ink-soft">
            {t("app.team.stats.total")}
          </span>
          <Users className="size-4 shrink-0 text-brand-strong" aria-hidden="true" />
        </div>
        <p className="mt-2 text-2xl font-bold tabular-nums text-ink">{totalMembers}</p>
      </div>

      <div className="rounded-2xl border border-line bg-paper p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-xs font-medium text-ink-soft">
            {t("app.team.stats.managers")}
          </span>
          <ShieldCheck className="size-4 shrink-0 text-brand-strong" aria-hidden="true" />
        </div>
        <p className="mt-2 text-2xl font-bold tabular-nums text-ink">{managersCount}</p>
      </div>

      <div className="rounded-2xl border border-line bg-paper p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-xs font-medium text-ink-soft">
            {t("app.team.stats.staff")}
          </span>
          <UserRound className="size-4 shrink-0 text-ink-soft" aria-hidden="true" />
        </div>
        <p className="mt-2 text-2xl font-bold tabular-nums text-ink">{staffCount}</p>
      </div>

      <div className="rounded-2xl border border-line bg-paper p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-xs font-medium text-ink-soft">
            {t(canManage ? "app.team.stats.activeInvites" : "app.team.stats.yourRole")}
          </span>
          <Link2 className="size-4 shrink-0 text-verified" aria-hidden="true" />
        </div>
        <p className="mt-2 truncate text-2xl font-bold tabular-nums text-ink">
          {canManage ? activeInvitesCount : t(`app.role.${viewerRole}`)}
        </p>
      </div>
    </section>
  );
}
