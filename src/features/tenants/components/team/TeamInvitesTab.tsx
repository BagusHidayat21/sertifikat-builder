"use client";

import { Clock, Link2, QrCode, ShieldOff } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/app/ConfirmDialog";
import { EmptyState } from "@/components/app/EmptyState";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { cn } from "@/lib/utils";
import { revokeAllInvites } from "../../actions";
import { CopyInviteButton, InviteButton, PruneInvitesButton, RevokeInviteButton } from "./InviteControls";
import { InviteQrDialog } from "./InviteQrDialog";
import { RoleChip, type TeamInviteItem } from "./RoleChip";

interface TeamInvitesTabProps {
  slug: string;
  origin: string;
  invites: TeamInviteItem[];
  inactiveInviteCount: number;
}

/** Active invite links table with QR modal, copy, revoke, bulk revoke-all, and prune inactive. */
export function TeamInvitesTab({
  slug,
  origin,
  invites,
  inactiveInviteCount,
}: TeamInvitesTabProps) {
  const { t } = useLanguage();
  const [qrInvite, setQrInvite] = useState<TeamInviteItem | null>(null);
  const [confirmRevokeAll, setConfirmRevokeAll] = useState(false);

  return (
    <>
      {invites.length === 0 ? (
        <EmptyState
          icon={Link2}
          title={t("app.team.noInvites")}
          action={<InviteButton slug={slug} origin={origin} />}
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-line bg-surface/60 text-xs font-semibold text-ink-soft">
                <th scope="col" className="px-5 py-2.5 font-semibold">{t("app.team.col.link")}</th>
                <th scope="col" className="px-4 py-2.5 font-semibold">{t("app.team.inviteRole")}</th>
                <th scope="col" className="px-4 py-2.5 font-semibold">{t("app.team.col.created")}</th>
                <th scope="col" className="px-4 py-2.5 font-semibold">{t("app.team.col.expires")}</th>
                <th scope="col" className="w-52 px-5 py-2.5 text-right">
                  <span className="sr-only">{t("app.list.actions")}</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {invites.map((invite) => {
                const urgent = invite.remainingDays !== null && invite.remainingDays <= 2;
                return (
                  <tr key={invite.id} className="transition-colors hover:bg-surface/40">
                    <td className="whitespace-nowrap px-5 py-3 align-middle font-mono text-[0.8125rem] text-ink">
                      /invite/{invite.tokenPreview}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 align-middle">
                      <RoleChip role={invite.role} label={t(`app.role.${invite.role}`)} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 align-middle text-xs tabular-nums text-ink-soft">
                      {invite.createdLabel}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 align-middle">
                      {invite.expiresLabel ? (
                        <span className="inline-flex items-center gap-1.5">
                          <span className="text-xs tabular-nums text-ink">{invite.expiresLabel}</span>
                          {invite.remainingDays !== null && (
                            <span
                              className={cn(
                                "inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[0.6875rem] font-semibold tabular-nums",
                                urgent ? "bg-warning/15 text-warning" : "bg-surface text-ink-soft",
                              )}
                            >
                              <Clock className="size-3" aria-hidden="true" />
                              {invite.remainingDays === 0
                                ? t("app.team.expiresToday")
                                : t("app.team.daysLeft", { count: invite.remainingDays })}
                            </span>
                          )}
                        </span>
                      ) : (
                        <span className="text-xs text-ink-soft">{t("app.team.noExpiry")}</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right align-middle">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setQrInvite(invite)}
                          aria-label={t("app.team.showQr")}
                          title={t("app.team.showQr")}
                          className={buttonStyles({ variant: "secondary", size: "icon", className: "size-8" })}
                        >
                          <QrCode className="size-3.5" aria-hidden="true" />
                        </button>
                        <CopyInviteButton url={invite.url} />
                        <RevokeInviteButton slug={slug} inviteId={invite.id} />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {(invites.length > 0 || inactiveInviteCount > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-surface/40 px-5 py-2.5 text-xs">
          <p className="text-ink-soft">
            {inactiveInviteCount > 0
              ? t("app.team.inactiveSummary", { count: inactiveInviteCount })
              : t("app.team.daysLeft", { count: 7 })}
          </p>
          <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
            {inactiveInviteCount > 0 && <PruneInvitesButton slug={slug} />}
            {invites.length > 1 && (
              <button
                type="button"
                onClick={() => setConfirmRevokeAll(true)}
                className={buttonStyles({
                  variant: "ghost",
                  size: "sm",
                  className: "text-danger hover:bg-danger/10 hover:text-danger",
                })}
              >
                <ShieldOff className="size-3.5" aria-hidden="true" />
                {t("app.team.revokeAll")}
              </button>
            )}
          </div>
        </div>
      )}

      <InviteQrDialog invite={qrInvite} onOpenChange={(open) => !open && setQrInvite(null)} />

      <ConfirmDialog
        open={confirmRevokeAll}
        onOpenChange={setConfirmRevokeAll}
        title={t("app.team.revokeAllTitle")}
        body={t("app.team.revokeAllBody", { count: invites.length })}
        confirmLabel={t("app.team.revokeAll")}
        onConfirm={async () => {
          const res = await revokeAllInvites(slug);
          if (!res.ok) {
            toast.error(t("app.error.save"));
            return false;
          }
          toast.success(t("app.team.revokedAll", { count: res.revoked }));
          return true;
        }}
      />
    </>
  );
}
