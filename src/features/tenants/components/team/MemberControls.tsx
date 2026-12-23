"use client";

import { LogOut, MoreHorizontal, ShieldCheck, Trash2, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/app/ConfirmDialog";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/app/Menu";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import type { OrgRole } from "@/lib/auth/session-types";
import { changeMemberRole, removeMember } from "../../actions";

interface MemberControlsProps {
  slug: string;
  memberId: string;
  name: string;
  role: Exclude<OrgRole, "owner">;
  isSelf: boolean;
  canChangeRole: boolean;
  activeInviteCount?: number;
}

/**
 * Role change and removal for one member, or self-leave for any non-owner member (manager/staff).
 * When kicking another member while active invite links exist, offers a one-click option (default
 * on) to revoke those links so the removed member cannot rejoin with an old link.
 */
export function MemberControls({
  slug,
  memberId,
  name,
  role,
  isSelf,
  canChangeRole,
  activeInviteCount = 0,
}: MemberControlsProps) {
  const { t } = useLanguage();
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [revokeInvites, setRevokeInvites] = useState(activeInviteCount > 0);
  const other = role === "manager" ? "staff" : "manager";

  function openConfirm() {
    setRevokeInvites(!isSelf && activeInviteCount > 0);
    setConfirm(true);
  }

  async function switchRole() {
    const { ok } = await changeMemberRole(slug, memberId, other);
    if (ok) toast.success(t("app.team.roleChanged", { name, role: t(`app.role.${other}`) }));
    else toast.error(t("app.error.save"));
  }

  return (
    <>
      {isSelf && !canChangeRole ? (
        <button
          type="button"
          onClick={openConfirm}
          aria-label={t("app.team.leave")}
          className={buttonStyles({
            variant: "ghost",
            size: "sm",
            className: "h-8 shrink-0 text-danger hover:bg-danger/10 hover:text-danger",
          })}
        >
          <LogOut className="size-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">{t("app.team.leaveShort")}</span>
        </button>
      ) : (
        <Menu>
          <MenuTrigger
            aria-label={t("app.list.actionsFor", { name })}
            className="grid size-8 place-items-center rounded-lg text-ink-soft transition-colors hover:bg-surface hover:text-ink data-[state=open]:bg-surface"
          >
            <MoreHorizontal className="size-4" aria-hidden="true" />
          </MenuTrigger>
          <MenuContent align="end" className="min-w-52">
            <MenuItem onSelect={() => void switchRole()}>
              {other === "manager" ? (
                <ShieldCheck className="text-ink-soft" aria-hidden="true" />
              ) : (
                <UserRound className="text-ink-soft" aria-hidden="true" />
              )}
              {t("app.team.makeRole", { role: t(`app.role.${other}`) })}
            </MenuItem>
            <MenuSeparator />
            <MenuItem onSelect={openConfirm} className="text-danger">
              {isSelf ? <LogOut aria-hidden="true" /> : <Trash2 aria-hidden="true" />}
              {t(isSelf ? "app.team.leave" : "app.team.remove")}
            </MenuItem>
          </MenuContent>
        </Menu>
      )}

      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={t(isSelf ? "app.team.leaveTitle" : "app.team.removeTitle")}
        body={t(isSelf ? "app.team.leaveBody" : "app.team.removeBody", { name })}
        confirmLabel={t(isSelf ? "app.team.leave" : "app.team.remove")}
        onConfirm={async () => {
          const { ok, revokedInvites } = await removeMember(slug, memberId, {
            revokeInvites: !isSelf && activeInviteCount > 0 && revokeInvites,
          });
          if (!ok) {
            toast.error(t("app.error.delete"));
            return false;
          }
          if (isSelf) {
            toast.success(t("app.team.left"));
            router.replace("/dashboard");
            router.refresh();
          } else if (revokedInvites > 0) {
            toast.success(t("app.team.removedWithRevoke", { name, count: revokedInvites }));
          } else {
            toast.success(t("app.team.removed", { name }));
          }
          return true;
        }}
      >
        {!isSelf && activeInviteCount > 0 && (
          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line bg-surface p-3 text-sm">
            <input
              type="checkbox"
              checked={revokeInvites}
              onChange={(event) => setRevokeInvites(event.target.checked)}
              className="mt-0.5 size-4 rounded border-line accent-brand"
            />
            <span className="min-w-0">
              <span className="block font-medium text-ink">
                {t("app.team.revokeInvitesOnRemove", { count: activeInviteCount })}
              </span>
              <span className="mt-0.5 block text-xs text-ink-soft">
                {t("app.team.revokeInvitesOnRemoveHint")}
              </span>
            </span>
          </label>
        )}
      </ConfirmDialog>
    </>
  );
}
