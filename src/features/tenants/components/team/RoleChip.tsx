import { Crown, ShieldCheck, UserRound } from "lucide-react";
import type { OrgRole } from "@/lib/auth/session-types";
import { cn } from "@/lib/utils";

export interface TeamMemberItem {
  memberId: string;
  userId: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  role: OrgRole;
  active: boolean;
  joinedAt: string;
  joinedLabel: string;
  isSelf: boolean;
  canChangeRole: boolean;
  canShowControls: boolean;
}

export interface TeamInviteItem {
  id: string;
  url: string;
  tokenPreview: string;
  role: "manager" | "staff";
  createdLabel: string;
  expiresLabel: string | null;
  remainingDays: number | null;
}

export interface TeamActivityEntry {
  id: string;
  action: string;
  actorName: string | null;
  actorRole: string | null;
  metadata: Record<string, unknown>;
  createdLabel: string;
}

export const ROLE_ORDER: Record<OrgRole, number> = {
  owner: 0,
  manager: 1,
  staff: 2,
};

export function RoleChip({ role, label }: { role: OrgRole; label: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium",
        role === "owner" && "bg-warning/15 text-ink",
        role === "manager" && "bg-brand/10 text-brand-strong",
        role === "staff" && "bg-surface text-ink-soft",
      )}
    >
      {role === "owner" && <Crown className="size-3 text-warning" aria-hidden="true" />}
      {role === "manager" && <ShieldCheck className="size-3 text-brand-strong" aria-hidden="true" />}
      {role === "staff" && <UserRound className="size-3 text-ink-soft" aria-hidden="true" />}
      {label}
    </span>
  );
}
