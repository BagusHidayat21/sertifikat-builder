"use client";

import { History, Link2, LogOut, ShieldCheck, UserCheck, UserMinus } from "lucide-react";
import { EmptyState } from "@/components/app/EmptyState";
import { useLanguage } from "@/contexts/language";
import type { TeamActivityEntry } from "./RoleChip";

function actionPresentation(action: string) {
  switch (action) {
    case "tenant_invite.created":
      return { icon: Link2, key: "app.team.activity.inviteCreated" as const };
    case "tenant_invite.accepted":
      return { icon: UserCheck, key: "app.team.activity.inviteAccepted" as const };
    case "tenant_member.role_changed":
      return { icon: ShieldCheck, key: "app.team.activity.roleChanged" as const };
    case "tenant_member.removed":
      return { icon: UserMinus, key: "app.team.activity.memberRemoved" as const };
    case "tenant_member.left":
      return { icon: LogOut, key: "app.team.activity.memberLeft" as const };
    default:
      return { icon: History, key: "app.team.activity.default" as const };
  }
}

/** Real chronological team & invite audit trail inside the Team workspace. */
export function TeamActivityTab({ activities }: { activities: TeamActivityEntry[] }) {
  const { t } = useLanguage();

  if (activities.length === 0) {
    return <EmptyState icon={History} title={t("app.team.activity.empty")} />;
  }

  return (
    <ul className="divide-y divide-line">
      {activities.map((entry) => {
        const { icon: Icon, key } = actionPresentation(entry.action);
        const roleMeta =
          typeof entry.metadata.new_role === "string"
            ? entry.metadata.new_role
            : typeof entry.metadata.role === "string"
              ? entry.metadata.role
              : null;
        const emailMeta =
          typeof entry.metadata.email === "string" ? entry.metadata.email : null;

        return (
          <li
            key={entry.id}
            className="flex items-start gap-3.5 px-5 py-3.5 transition-colors hover:bg-surface/40"
          >
            <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-surface text-ink-soft">
              <Icon className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm text-ink">
                <span className="font-semibold">
                  {entry.actorName ?? t("app.team.activity.system")}
                </span>{" "}
                <span className="text-ink-soft">{t(key)}</span>
              </p>
              {(roleMeta || emailMeta) && (
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-ink-soft">
                  {emailMeta && (
                    <span className="rounded bg-surface px-1.5 py-0.5 font-mono">
                      {emailMeta}
                    </span>
                  )}
                  {roleMeta && (
                    <span className="rounded bg-brand/10 px-1.5 py-0.5 font-medium text-brand-strong">
                      {roleMeta}
                    </span>
                  )}
                </div>
              )}
            </div>
            <span className="shrink-0 whitespace-nowrap text-xs tabular-nums text-ink-soft">
              {entry.createdLabel}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
