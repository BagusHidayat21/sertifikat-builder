"use client";

import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { AppDialog, dialogBody, dialogFooter } from "@/components/app/AppDialog";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { CopyInviteButton } from "./InviteControls";
import { RoleChip, type TeamInviteItem } from "./RoleChip";

interface InviteQrDialogProps {
  invite: TeamInviteItem | null;
  onOpenChange: (open: boolean) => void;
}

/** Modal displaying a scannable QR code for an organization invite link. */
export function InviteQrDialog({ invite, onOpenChange }: InviteQrDialogProps) {
  const { t } = useLanguage();
  const [qrData, setQrData] = useState<{ url: string; src: string } | null>(null);
  const url = invite?.url ?? null;

  useEffect(() => {
    if (!url) return;
    let active = true;
    void QRCode.toDataURL(url, { width: 240, margin: 2 }).then(
      (src) => {
        if (active) setQrData({ url, src });
      },
      () => {
        if (active) setQrData(null);
      },
    );
    return () => {
      active = false;
    };
  }, [url]);

  const readySrc = url && qrData?.url === url ? qrData.src : null;

  return (
    <AppDialog
      open={Boolean(invite)}
      onOpenChange={onOpenChange}
      size="sm"
      title={t("app.team.qrTitle")}
    >
      {invite && (
        <>
          <div className={`${dialogBody} flex flex-col items-center gap-4 text-center`}>
            <RoleChip role={invite.role} label={t(`app.role.${invite.role}`)} />
            <div className="grid size-52 place-items-center overflow-hidden rounded-2xl border border-line bg-paper p-2 shadow-sm">
              {readySrc ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={readySrc} alt={t("app.team.qrTitle")} className="size-full rounded-lg" />
              ) : (
                <Loader2 className="size-6 animate-spin text-ink-soft" aria-hidden="true" />
              )}
            </div>
            <p className="w-full break-all rounded-xl border border-line bg-surface px-3 py-2 font-mono text-xs text-ink-soft">
              {invite.url}
            </p>
          </div>
          <div className={dialogFooter}>
            <CopyInviteButton url={invite.url} />
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className={buttonStyles({ variant: "secondary", size: "sm" })}
            >
              {t("common.close")}
            </button>
          </div>
        </>
      )}
    </AppDialog>
  );
}
