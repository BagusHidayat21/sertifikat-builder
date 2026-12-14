"use client";

import { Loader2, RotateCcw, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { AppDialog, dialogBody, dialogFooter } from "@/components/app/AppDialog";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { FormAlert } from "@/features/auth";
import { mapInChunks } from "@/lib/utils/chunk";
import { deleteCertificate } from "../../mutations";

const BULK_DELETE_CONCURRENCY = 4;

interface BulkDeleteCertificatesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  certificateIds: string[];
  onAllDeleted: () => void;
  onPartialDeleted: (remainingFailedIds: string[]) => void;
}

/**
 * Deletes multiple selected certificates through DELETE /api/certificates/[id] with bounded
 * concurrency so both Storage objects and DB rows are removed safely, with one-click retry for
 * any failures.
 */
export function BulkDeleteCertificatesDialog({
  open,
  onOpenChange,
  certificateIds,
  onAllDeleted,
  onPartialDeleted,
}: BulkDeleteCertificatesDialogProps) {
  const { t } = useLanguage();
  const router = useRouter();
  const [targetIds, setTargetIds] = useState<string[]>(certificateIds);
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(0);
  const [partialResult, setPartialResult] = useState<{
    deleted: number;
    failedIds: string[];
  } | null>(null);

  async function runDelete(ids: string[]) {
    if (running || ids.length === 0) return;
    setRunning(true);
    setDone(0);
    setPartialResult(null);

    let deleted = 0;
    const failedIds: string[] = [];

    await mapInChunks(ids, 1, BULK_DELETE_CONCURRENCY, async ([id]) => {
      try {
        await deleteCertificate(id);
        deleted++;
      } catch (err) {
        console.error(`[certificates] bulk delete failed for ${id}:`, err);
        failedIds.push(id);
      } finally {
        setDone((prev) => prev + 1);
      }
    });

    setRunning(false);
    if (deleted > 0) router.refresh();

    if (failedIds.length === 0) {
      toast.success(t("app.certs.bulkDelete.done", { count: deleted }));
      onAllDeleted();
      onOpenChange(false);
      return;
    }

    setTargetIds(failedIds);
    setPartialResult({ deleted, failedIds });
    onPartialDeleted(failedIds);
  }

  const total = targetIds.length;
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;

  return (
    <AppDialog
      open={open}
      onOpenChange={(next) => !running && onOpenChange(next)}
      title={t("app.certs.bulkDelete.title", { count: total })}
      size="sm"
    >
      <div className={`${dialogBody} space-y-4`}>
        {partialResult ? (
          <FormAlert tone="error">
            {t("app.certs.bulkDelete.partial", {
              deleted: partialResult.deleted,
              failed: partialResult.failedIds.length,
            })}
          </FormAlert>
        ) : (
          <p className="text-[0.9375rem] leading-relaxed text-ink-soft">
            {t("app.certs.bulkDelete.body")}
          </p>
        )}

        {running && (
          <div className="space-y-2">
            <p className="text-sm font-medium text-ink" aria-live="polite">
              {t("app.certs.bulkDelete.progress", { done, total })}
            </p>
            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={total}
              aria-valuenow={done}
              className="h-2 overflow-hidden rounded-full bg-surface"
            >
              <div
                className="h-full rounded-full bg-danger transition-[width] duration-200 motion-reduce:transition-none"
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>
        )}
      </div>

      <div className={dialogFooter}>
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          disabled={running}
          className={buttonStyles({ variant: "secondary", size: "sm" })}
        >
          {t("common.cancel")}
        </button>
        <button
          type="button"
          onClick={() => void runDelete(targetIds)}
          disabled={running}
          aria-busy={running}
          className={buttonStyles({
            size: "sm",
            className: "bg-danger text-paper hover:bg-danger/90",
          })}
        >
          {running ? (
            <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
          ) : partialResult ? (
            <RotateCcw aria-hidden="true" />
          ) : (
            <Trash2 aria-hidden="true" />
          )}
          {partialResult
            ? t("app.certs.bulkDelete.retry", { count: targetIds.length })
            : t("app.certs.bulkDelete.confirm", { count: total })}
        </button>
      </div>
    </AppDialog>
  );
}
