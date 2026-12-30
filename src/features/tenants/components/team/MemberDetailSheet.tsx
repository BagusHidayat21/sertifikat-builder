"use client";

import { CalendarDays, Check, Copy, Mail, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { AppSheet } from "@/components/app/AppSheet";
import { UserAvatar } from "@/components/app/UserAvatar";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import type { TranslationKey } from "@/contexts/language/translations/id";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import type { OrgRole } from "@/lib/auth/session-types";
import { cn } from "@/lib/utils";
import { MemberControls } from "./MemberControls";
import { RoleChip, type TeamMemberItem } from "./RoleChip";

const ROLE_CAPABILITIES: Record<OrgRole, readonly TranslationKey[]> = {
  owner: [
    "app.team.matrix.issue",
    "app.team.matrix.recipients",
    "app.team.matrix.templates",
    "app.team.matrix.bulkPrint",
    "app.team.matrix.team",
    "app.team.matrix.billing",
    "app.team.matrix.settings",
  ],
  manager: [
    "app.team.matrix.issue",
    "app.team.matrix.recipients",
    "app.team.matrix.templates",
    "app.team.matrix.bulkPrint",
    "app.team.matrix.team",
  ],
  staff: ["app.team.matrix.issue", "app.team.matrix.recipients"],
};

interface MemberDetailSheetProps {
  member: TeamMemberItem | null;
  slug: string;
  activeInviteCount: number;
  onOpenChange: (open: boolean) => void;
}

/** Slide-over profile drawer for inspecting a team member's role, email, and capabilities. */
export function MemberDetailSheet({
  member,
  slug,
  activeInviteCount,
  onOpenChange,
}: MemberDetailSheetProps) {
  const { t } = useLanguage();
  const { isCopied, copy } = useCopyToClipboard(2000);

  return (
    <AppSheet
      open={Boolean(member)}
      onOpenChange={onOpenChange}
      size="md"
      title={member?.name ?? ""}
      aside={
        member?.isSelf ? (
          <span className="rounded bg-brand/10 px-1.5 py-0.5 text-[0.6875rem] font-semibold text-brand-strong">
            {t("app.team.you")}
          </span>
        ) : undefined
      }
      footer={
        member && member.role !== "owner" && member.canShowControls ? (
          <div className="flex w-full items-center justify-between gap-2">
            <span className="text-xs text-ink-soft">{t("app.list.actions")}</span>
            <MemberControls
              slug={slug}
              memberId={member.memberId}
              name={member.name}
              role={member.role}
              isSelf={member.isSelf}
              canChangeRole={member.canChangeRole}
              activeInviteCount={activeInviteCount}
            />
          </div>
        ) : undefined
      }
    >
      {member && (
        <div className="space-y-5 px-5 py-5">
          <div className="flex items-center gap-3.5">
            <UserAvatar name={member.name} avatarUrl={member.avatarUrl} size="lg" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-base font-bold text-ink">{member.name}</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <RoleChip role={member.role} label={t(`app.role.${member.role}`)} />
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-soft">
                  <span
                    aria-hidden="true"
                    className={cn(
                      "size-1.5 rounded-full",
                      member.active ? "bg-verified" : "bg-ink-soft/40",
                    )}
                  />
                  {member.active ? t("app.team.statusActive") : t("app.team.inactive")}
                </span>
              </div>
            </div>
          </div>

          <dl className="divide-y divide-line overflow-hidden rounded-xl border border-line text-sm">
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <dt className="flex shrink-0 items-center gap-2 text-xs text-ink-soft">
                <Mail className="size-3.5" aria-hidden="true" />
                Email
              </dt>
              <dd className="flex min-w-0 items-center gap-1.5">
                <span className="truncate font-medium text-ink">{member.email}</span>
                {member.email !== "–" && (
                  <button
                    type="button"
                    aria-label={t("app.team.copyEmail")}
                    title={t("app.team.copyEmail")}
                    onClick={async () => {
                      if (await copy(member.email, member.memberId)) {
                        toast.success(t("app.team.emailCopied"));
                      }
                    }}
                    className={buttonStyles({ variant: "ghost", size: "icon", className: "size-7" })}
                  >
                    {isCopied(member.memberId) ? (
                      <Check className="size-3.5 text-verified" aria-hidden="true" />
                    ) : (
                      <Copy className="size-3.5" aria-hidden="true" />
                    )}
                  </button>
                )}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <dt className="flex shrink-0 items-center gap-2 text-xs text-ink-soft">
                <CalendarDays className="size-3.5" aria-hidden="true" />
                {t("app.team.col.joined")}
              </dt>
              <dd className="font-medium tabular-nums text-ink">{member.joinedLabel}</dd>
            </div>
          </dl>

          <div className="space-y-2.5">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold text-ink-soft">
              <ShieldCheck className="size-3.5" aria-hidden="true" />
              {t("app.team.rolesTitle")}
            </h3>
            <ul className="space-y-2 rounded-xl border border-line bg-surface/40 p-3.5 text-sm">
              {ROLE_CAPABILITIES[member.role].map((key) => (
                <li key={key} className="flex items-center gap-2 text-ink">
                  <Check className="size-4 shrink-0 text-verified" aria-hidden="true" />
                  <span>{t(key)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </AppSheet>
  );
}
