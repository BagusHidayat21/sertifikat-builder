"use client";

import { Download, Loader2, Printer } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AppDialog, dialogBody, dialogFooter } from "@/components/app/AppDialog";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { saveBytes } from "@/lib/utils/download-file";
import type { PdfExportMode, PrintColorMode, PrintFileSuffix, PrintSides } from "../../print-plan";
import { printFileName } from "../../print-plan";

export interface PrintRequest {
  certificateIds: string[];
  /** Certificate number or batch name, for the file name. */
  label: string;
  /** Initial PDF mode when opened ("full" or "print"). Defaults to "print". */
  defaultMode?: PdfExportMode;
}

interface PrintOverlayDialogProps {
  request: PrintRequest | null;
  onOpenChange: (open: boolean) => void;
}

interface ReadyFile {
  fileName: string;
  suffix?: PrintFileSuffix;
  bytes: Uint8Array;
  pages: number;
}

const SIDES: PrintSides[] = ["front", "back", "separate", "both"];
const MODES: PdfExportMode[] = ["full", "print"];
const COLOR_MODES: PrintColorMode[] = ["template", "color", "monochrome"];

/**
 * Downloads one certificate or a whole issue run as PDF: either full design (with template
 * background) or print version (for pre-printed blank paper), in 1 PDF or 2 separate PDFs.
 */
export function PrintOverlayDialog({ request, onOpenChange }: PrintOverlayDialogProps) {
  const { t } = useLanguage();
  const [mode, setMode] = useState<PdfExportMode>(request?.defaultMode ?? "print");
  const [colorMode, setColorMode] = useState<PrintColorMode>("template");
  const [sides, setSides] = useState<PrintSides>("front");
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [readyFiles, setReadyFiles] = useState<ReadyFile[] | null>(null);
  const count = request?.certificateIds.length ?? 0;

  const [prevRequest, setPrevRequest] = useState<PrintRequest | null>(request);
  if (request !== prevRequest) {
    setPrevRequest(request);
    if (request) {
      setMode(request.defaultMode ?? "print");
      setColorMode("template");
      setReadyFiles(null);
    }
  }

  function handleOpenChange(next: boolean) {
    if (busy) return;
    if (!next) setReadyFiles(null);
    onOpenChange(next);
  }

  async function download() {
    if (!request || busy) return;
    setBusy(true);
    setProgress(null);
    setReadyFiles(null);
    try {
      const { renderPrintJob } = await import("../../print-overlay");
      const result = await renderPrintJob(
        request.certificateIds,
        sides,
        (done, total) => setProgress({ done, total }),
        mode,
        colorMode,
      );
      if (result.skipped.length > 0) {
        toast.warning(
          t("app.print.skipped", {
            count: result.skipped.length,
            numbers: result.skipped.slice(0, 5).join(", "),
          }),
        );
      }
      if (result.files.length === 0) {
        toast.error(sides === "back" ? t("app.print.noBack") : t("app.print.none"));
        return;
      }

      const generated: ReadyFile[] = result.files.map((file) => ({
        ...file,
        fileName: printFileName(request.label, file.suffix, mode),
      }));

      for (const [index, file] of generated.entries()) {
        if (index > 0) await new Promise((resolve) => setTimeout(resolve, 250));
        saveBytes(file.bytes, file.fileName);
      }

      if (generated.length > 1) {
        setReadyFiles(generated);
        toast.success(
          t(mode === "full" ? "app.print.full.doneSeparate" : "app.print.doneSeparate", {
            pages: result.pages,
          }),
        );
      } else {
        toast.success(
          t(mode === "full" ? "app.print.full.done" : "app.print.done", { pages: result.pages }),
        );
        onOpenChange(false);
      }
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
      onOpenChange={handleOpenChange}
      title={t(mode === "full" ? "app.print.full.title" : "app.print.title")}
      description={t(mode === "full" ? "app.print.full.lead" : "app.print.lead")}
    >
      <div className={dialogBody}>
        <p className="text-sm font-semibold text-ink">{t("app.print.count", { count })}</p>
        <fieldset className="mt-4">
          <legend className="text-sm font-semibold text-ink">{t("app.print.mode")}</legend>
          <div className="mt-2 space-y-2">
            {MODES.map((value) => (
              <label key={value} className="flex cursor-pointer items-center gap-2.5 text-sm">
                <input
                  type="radio"
                  name="print-mode"
                  value={value}
                  checked={mode === value}
                  onChange={() => {
                    setMode(value);
                    setReadyFiles(null);
                  }}
                  disabled={busy}
                  className="size-4 accent-brand"
                />
                {t(`app.print.mode.${value}`)}
              </label>
            ))}
          </div>
        </fieldset>
        {mode === "print" && (
          <fieldset className="mt-4">
            <legend className="text-sm font-semibold text-ink">{t("app.print.color")}</legend>
            <div className="mt-2 space-y-2">
              {COLOR_MODES.map((value) => (
                <label key={value} className="flex cursor-pointer items-center gap-2.5 text-sm">
                  <input
                    type="radio"
                    name="print-color"
                    value={value}
                    checked={colorMode === value}
                    onChange={() => {
                      setColorMode(value);
                      setReadyFiles(null);
                    }}
                    disabled={busy}
                    className="size-4 accent-brand"
                  />
                  {t(`app.print.color.${value}`)}
                </label>
              ))}
            </div>
          </fieldset>
        )}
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
                  onChange={() => {
                    setSides(value);
                    setReadyFiles(null);
                  }}
                  disabled={busy}
                  className="size-4 accent-brand"
                />
                {t(`app.print.${value}`)}
              </label>
            ))}
          </div>
        </fieldset>
        {readyFiles && readyFiles.length > 1 && (
          <div className="mt-4 rounded-xl border border-line bg-surface px-4 py-3 text-sm">
            <p className="text-ink-soft">{t("app.print.separateHint")}</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {readyFiles.map((file) => (
                <button
                  key={file.fileName}
                  type="button"
                  onClick={() => saveBytes(file.bytes, file.fileName)}
                  className={buttonStyles({ variant: "secondary", size: "sm" })}
                >
                  <Download aria-hidden="true" />
                  {file.suffix === "belakang"
                    ? t("app.print.redownloadBack", { pages: file.pages })
                    : t("app.print.redownloadFront", { pages: file.pages })}
                </button>
              ))}
            </div>
          </div>
        )}
        <p className="mt-4 rounded-xl bg-surface px-4 py-3 text-sm text-ink-soft">
          {t(mode === "full" ? "app.print.full.tip" : "app.print.tip")}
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
          ) : mode === "full" ? (
            <Download aria-hidden="true" />
          ) : (
            <Printer aria-hidden="true" />
          )}
          {t(mode === "full" ? "app.print.full.download" : "app.print.download")}
        </button>
      </div>
    </AppDialog>
  );
}
