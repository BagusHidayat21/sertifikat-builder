"use client";

import { Loader2, RefreshCw, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AppDialog, dialogBody, dialogFooter } from "@/components/app/AppDialog";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { FormAlert } from "@/features/auth";
import { rerenderCertificatesBatch } from "../../bulk-rerender";

interface BulkRerenderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  certificateIds: string[];
  onCompleted?: () => void;
}

/**
 * Re-renders selected certificates or a whole batch in place using the template's latest layout,
 * keeping existing certificate numbers, QR codes, and `/verify/...` URLs intact.
 */
export function BulkRerenderDialog({
  open,
  onOpenChange,
  certificateIds,
  onCompleted,
}: BulkRerenderDialogProps) {
  const { t } = useLanguage();
  const router = useRouter();
  const [targetIds, setTargetIds] = useState<string[]>(certificateIds);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: certificateIds.length });
  const [summary, setSummary] = useState<{
    updated: number;
    skipped: string[];
    failedIds: string[];
    aborted: boolean;
  } | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  async function runRerender(ids: string[]) {
    if (running || ids.length === 0) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setRunning(true);
    setProgress({ done: 0, total: ids.length });
    setSummary(null);

    try {
      const result = await rerenderCertificatesBatch(ids, {
        signal: controller.signal,
        onProgress: (done, total) => setProgress({ done, total }),
      });

      if (result.updated > 0) router.refresh();

      if (result.failed.length === 0 && result.skipped.length === 0 && !result.aborted) {
        toast.success(t("app.certs.bulkRerender.done", { count: result.updated }));
        onCompleted?.();
        onOpenChange(false);
        return;
      }

      const failedIds = result.failed.map((f) => f.id);
      if (failedIds.length > 0) setTargetIds(failedIds);
      setSummary({
        updated: result.updated,
        skipped: result.skipped,
        failedIds,
        aborted: result.aborted,
      });
    } catch (err) {
      console.error("[certificates] bulk rerender crashed:", err);
      toast.error(t("app.certs.bulkRerender.failed"));
    } finally {
      abortRef.current = null;
      setRunning(false);
    }
  }

  function handleCancel() {
    if (running) {
      abortRef.current?.abort();
      return;
    }
    onOpenChange(false);
  }

  const total = progress.total || targetIds.length;
  const percent = total > 0 ? Math.round((progress.done / total) * 100) : 0;

  return (
    <AppDialog
      open={open}
      onOpenChange={(next) => !running && onOpenChange(next)}
      title={t("app.certs.bulkRerender.title", { count: targetIds.length })}
      size="sm"
    >
      <div className={`${dialogBody} space-y-4`}>
        {summary ? (
          <FormAlert tone={summary.failedIds.length > 0 ? "error" : "info"}>
            {t("app.certs.bulkRerender.partial", {
              updated: summary.updated,
              skipped: summary.skipped.length,
              failed: summary.failedIds.length,
            })}
          </FormAlert>
        ) : (
          <p className="text-[0.9375rem] leading-relaxed text-ink-soft">
            {t("app.certs.bulkRerender.body")}
          </p>
        )}

        {running && (
          <div className="space-y-2">
            <p className="text-sm font-medium text-ink" aria-live="polite">
              {t("app.certs.bulkRerender.progress", { done: progress.done, total })}
            </p>
            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={total}
              aria-valuenow={progress.done}
              className="h-2 overflow-hidden rounded-full bg-surface"
            >
              <div
                className="h-full rounded-full bg-brand transition-[width] duration-200 motion-reduce:transition-none"
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>
        )}
      </div>

      <div className={dialogFooter}>
        <button
          type="button"
          onClick={handleCancel}
          className={buttonStyles({ variant: "secondary", size: "sm" })}
        >
          {running ? t("app.certs.bulkRerender.stop") : t("common.cancel")}
        </button>
        <button
          type="button"
          onClick={() => void runRerender(targetIds)}
          disabled={running || targetIds.length === 0}
          aria-busy={running}
          className={buttonStyles({ size: "sm" })}
        >
          {running ? (
            <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
          ) : summary && summary.failedIds.length > 0 ? (
            <RotateCcw aria-hidden="true" />
          ) : (
            <RefreshCw aria-hidden="true" />
          )}
          {summary && summary.failedIds.length > 0
            ? t("app.certs.bulkRerender.retry", { count: summary.failedIds.length })
            : t("app.certs.bulkRerender.confirm", { count: targetIds.length })}
        </button>
      </div>
    </AppDialog>
  );
}
