"use client";

import { Loader2, Printer } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AppDialog, dialogBody, dialogFooter } from "@/components/app/AppDialog";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { saveBytes } from "@/lib/utils/download-file";
import type { PrintSides } from "../../print-plan";
import { printFileName } from "../../print-plan";

export interface PrintRequest {
  certificateIds: string[];
  /** Certificate number or batch name, for the file name. */
  label: string;
}

interface PrintOverlayDialogProps {
  request: PrintRequest | null;
  onOpenChange: (open: boolean) => void;
}

const SIDES: PrintSides[] = ["front", "both"];

/**
 * Downloads the print version of one certificate or a whole issue run: one PDF, one page per
 * certificate (or front and score page), drawn on demand in this browser and never stored.
 */
export function PrintOverlayDialog({ request, onOpenChange }: PrintOverlayDialogProps) {
  const { t } = useLanguage();
  const [sides, setSides] = useState<PrintSides>("front");
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const count = request?.certificateIds.length ?? 0;

  async function download() {
    if (!request || busy) return;
    setBusy(true);
    setProgress(null);
    try {
      const { renderPrintJob } = await import("../../print-overlay");
      const result = await renderPrintJob(request.certificateIds, sides, (done, total) =>
        setProgress({ done, total }),
      );
      if (result.skipped.length > 0) {
        toast.warning(
          t("app.print.skipped", {
            count: result.skipped.length,
            numbers: result.skipped.slice(0, 5).join(", "),
          }),
        );
      }
      if (result.pages === 0) {
        toast.error(t("app.print.none"));
        return;
      }
      saveBytes(result.bytes, printFileName(request.label));
      toast.success(t("app.print.done", { pages: result.pages }));
      onOpenChange(false);
    } catch (error) {
      console.error("[print] Failed to make the print PDF:", error);
      toast.error(t("app.print.failed"));
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }

  return (
    <AppDialog
      open={Boolean(request)}
      onOpenChange={(next) => !busy && onOpenChange(next)}
      title={t("app.print.title")}
      description={t("app.print.lead")}
    >
      <div className={dialogBody}>
        <p className="text-sm font-semibold text-ink">{t("app.print.count", { count })}</p>
        <fieldset className="mt-4">
          <legend className="text-sm font-semibold text-ink">{t("app.print.sides")}</legend>
          <div className="mt-2 space-y-2">
            {SIDES.map((value) => (
              <label key={value} className="flex cursor-pointer items-center gap-2.5 text-sm">
                <input
                  type="radio"
                  name="print-sides"
                  value={value}
                  checked={sides === value}
                  onChange={() => setSides(value)}
                  disabled={busy}
                  className="size-4 accent-brand"
                />
                {t(`app.print.${value}`)}
              </label>
            ))}
          </div>
        </fieldset>
        <p className="mt-4 rounded-xl bg-surface px-4 py-3 text-sm text-ink-soft">
          {t("app.print.tip")}
        </p>
      </div>
      <div className={dialogFooter}>
        <p className="flex-1 self-center text-sm text-ink-soft" aria-live="polite">
          {busy &&
            (progress
              ? t("app.print.working", { done: progress.done, total: progress.total })
              : t("app.print.preparing"))}
        </p>
        <button
          type="button"
          onClick={() => void download()}
          disabled={busy || count === 0}
          className={buttonStyles({ size: "sm" })}
        >
          {busy ? (
            <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
          ) : (
            <Printer aria-hidden="true" />
          )}
          {t("app.print.download")}
        </button>
      </div>
    </AppDialog>
  );
}
