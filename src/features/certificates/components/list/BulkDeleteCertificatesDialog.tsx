"use client";

import { Loader2, RotateCcw, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AppDialog, dialogBody, dialogFooter } from "@/components/app/AppDialog";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { FormAlert } from "@/features/auth";
import { mapInChunks } from "@/lib/utils/chunk";
import { cleanupOrphanBatchMembers } from "../../actions/bulk";
import { deleteCertificate } from "../../mutations";
import { getCertificatesByIds } from "../../queries";

const BULK_DELETE_CONCURRENCY = 4;

interface BulkDeleteCertificatesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  certificateIds: string[];
  organizationSlug?: string;
  defaultCleanupOrphans?: boolean;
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
  organizationSlug,
  defaultCleanupOrphans = false,
  onAllDeleted,
  onPartialDeleted,
}: BulkDeleteCertificatesDialogProps) {
  const { t } = useLanguage();
  const router = useRouter();
  const [targetIds, setTargetIds] = useState<string[]>(certificateIds);
  const [cleanupOrphans, setCleanupOrphans] = useState(defaultCleanupOrphans);
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(0);
  const [partialResult, setPartialResult] = useState<{
    deleted: number;
    failedIds: string[];
  } | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  async function runDelete(ids: string[]) {
    if (running || ids.length === 0) return;
    setRunning(true);
    setDone(0);
    setPartialResult(null);

    let candidateMemberIds: string[] = [];
    if (organizationSlug && cleanupOrphans) {
      try {
        const certs = await getCertificatesByIds(ids);
        candidateMemberIds = [
          ...new Set(certs.map((c) => c.member_id).filter((id): id is string => Boolean(id))),
        ];
      } catch (err) {
        console.error("[certificates] failed to resolve member_ids before bulk delete:", err);
      }
    }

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
        if (mountedRef.current) setDone((prev) => prev + 1);
      }
    });

    if (!mountedRef.current) return;
    let cleanedMembers = 0;
    if (organizationSlug && cleanupOrphans && deleted > 0 && candidateMemberIds.length > 0) {
      const cleanup = await cleanupOrphanBatchMembers(organizationSlug, candidateMemberIds);
      if (cleanup.ok) cleanedMembers = cleanup.deleted;
    }

    setRunning(false);
    if (deleted > 0) router.refresh();

    if (failedIds.length === 0) {
      toast.success(
        cleanedMembers > 0
          ? t("app.certs.bulkDelete.doneWithMembers", {
              count: deleted,
              members: cleanedMembers,
            })
          : t("app.certs.bulkDelete.done", { count: deleted }),
      );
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

        {organizationSlug && (
          <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-line bg-surface/60 px-3 py-2.5 text-xs text-ink">
            <input
              type="checkbox"
              checked={cleanupOrphans}
              disabled={running}
              onChange={(e) => setCleanupOrphans(e.target.checked)}
              className="mt-0.5 size-4 shrink-0 accent-brand"
            />
            <span>{t("app.certs.bulkDelete.cleanupOrphans")}</span>
          </label>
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
