"use client";

import { CalendarPlus, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { buttonStyles } from "@/components/site/button-styles";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useLanguage } from "@/contexts/language";
import { renewCertificatesRetention } from "../../actions/bulk";

interface BulkRenewRetentionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationSlug: string;
  certificateIds: string[];
  onCompleted: () => void;
}

/** Confirmation dialog to renew storage retention (+10 years) for selected certificates. */
export function BulkRenewRetentionDialog({
  open,
  onOpenChange,
  organizationSlug,
  certificateIds,
  onCompleted,
}: BulkRenewRetentionDialogProps) {
  const { t } = useLanguage();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function handleConfirm() {
    if (busy || certificateIds.length === 0) return;
    setBusy(true);
    try {
      const result = await renewCertificatesRetention(organizationSlug, {
        certificateIds,
      });
      if (!result.ok) {
        toast.error(
          result.error === "INSUFFICIENT_CREDITS"
            ? t("app.certs.retention.insufficientCredits")
            : t("app.certs.retention.renewFailed"),
        );
        return;
      }
      toast.success(t("app.certs.retention.renewSuccess", { count: result.renewedCount }));
      onCompleted();
      onOpenChange(false);
      router.refresh();
    } catch {
      toast.error(t("app.certs.retention.renewFailed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (!busy ? onOpenChange(next) : undefined)}>
      <DialogContent className="w-[calc(100vw-2rem)] max-w-md rounded-2xl p-5">
        <DialogHeader className="space-y-1.5 text-left">
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-ink">
            <CalendarPlus className="size-4 text-brand-strong" aria-hidden="true" />
            {t("app.certs.retention.renewTitle")}
          </DialogTitle>
          <DialogDescription className="text-xs text-ink-soft">
            {t("app.certs.retention.renewBody", { count: certificateIds.length })}
          </DialogDescription>
        </DialogHeader>

        <DialogFooter className="mt-2 gap-2 sm:justify-end">
          <button
            type="button"
            disabled={busy}
            onClick={() => onOpenChange(false)}
            className={buttonStyles({ variant: "secondary", size: "sm" })}
          >
            {t("app.action.cancel")}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleConfirm()}
            className={buttonStyles({ size: "sm", className: "gap-1.5" })}
          >
            {busy && (
              <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            )}
            {t("app.certs.retention.renewConfirm")}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
