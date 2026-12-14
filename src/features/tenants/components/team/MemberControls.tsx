"use client";

import { MoreHorizontal, ShieldCheck, Trash2, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/app/ConfirmDialog";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/app/Menu";
import { useLanguage } from "@/contexts/language";
import type { OrgRole } from "@/lib/auth/session-types";
import { changeMemberRole, removeMember } from "../../actions";

interface MemberControlsProps {
  slug: string;
  memberId: string;
  name: string;
  role: Exclude<OrgRole, "owner">;
  isSelf: boolean;
}

/** Role change and removal for one member (owners and managers; the owner's row has none). */
export function MemberControls({ slug, memberId, name, role, isSelf }: MemberControlsProps) {
  const { t } = useLanguage();
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const other = role === "manager" ? "staff" : "manager";

  async function switchRole() {
    const { ok } = await changeMemberRole(slug, memberId, other);
    if (ok) toast.success(t("app.team.roleChanged", { name, role: t(`app.role.${other}`) }));
    else toast.error(t("app.error.save"));
  }

  return (
    <>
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
          <MenuItem onSelect={() => setConfirm(true)} className="text-danger">
            <Trash2 aria-hidden="true" />
            {t(isSelf ? "app.team.leave" : "app.team.remove")}
          </MenuItem>
        </MenuContent>
      </Menu>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={t(isSelf ? "app.team.leaveTitle" : "app.team.removeTitle")}
        body={t(isSelf ? "app.team.leaveBody" : "app.team.removeBody", { name })}
        confirmLabel={t(isSelf ? "app.team.leave" : "app.team.remove")}
        onConfirm={async () => {
          const { ok } = await removeMember(slug, memberId);
          if (!ok) {
            toast.error(t("app.error.delete"));
            return false;
          }
          toast.success(t("app.team.removed", { name }));
          // Leaving the organization: its pages are no longer reachable.
          if (isSelf) {
            router.replace("/dashboard");
            router.refresh();
          }
          return true;
        }}
      />
    </>
  );
}
