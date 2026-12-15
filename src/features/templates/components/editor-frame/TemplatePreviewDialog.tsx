"use client";

import Image from "next/image";
import { AlertTriangle, Download, Loader2 } from "lucide-react";
import { useState } from "react";
import { AppDialog, dialogFooter } from "@/components/app/AppDialog";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import type { CertificateSide } from "@/lib/render/build-render-params";
import type { RenderMode } from "@/lib/render/print-mode";
import { cn } from "@/lib/utils";
import type { PrintSettings } from "@/types/template-layout";
import { type PreviewSideInput, useTemplatePreview } from "../../hooks/useTemplatePreview";
import { PREVIEW_SAMPLE } from "../../preview-sample";

interface TemplatePreviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  template: { id: string; name: string; category: string | null; orientation: string | null };
  sides: PreviewSideInput[];
  previewTexts: Record<string, string>;
  /** Aspect of the front design, for the placeholder while drawing. */
  aspect: { width: number; height: number } | null;
  printSettings?: PrintSettings;
}

/**
 * "Preview" in the layout editor: the certificate drawn by the issuing renderer with sample
 * data (photo and QR included), one tab per side, with a warning for text that does not fit.
 */
export function TemplatePreviewDialog({
  open,
  onOpenChange,
  template,
  sides,
  previewTexts,
  aspect,
  printSettings,
}: TemplatePreviewDialogProps) {
  const { t } = useLanguage();
  const [tab, setTab] = useState<CertificateSide>("certificate");
  const [mode, setMode] = useState<RenderMode>("full");
  const preview = useTemplatePreview({
    open,
    templateId: template.id,
    templateName: template.name,
    sides,
    previewTexts,
    mode,
    printSettings,
  });

  const rendered = preview.status === "ready" ? preview.sides : [];
  const current = rendered.find((side) => side.side === tab) ?? rendered[0];
  const overflow = [...new Set(rendered.flatMap((side) => side.overflow))];
  const orientation =
    template.orientation === "portrait"
      ? t("app.templates.portrait")
      : template.orientation === "landscape"
        ? t("app.templates.landscape")
        : null;
  const facts = [
    template.category,
    orientation,
    current ? `${current.width} × ${current.height} px` : null,
  ].filter(Boolean);

  function close() {
    setTab("certificate");
    setMode("full");
    onOpenChange(false);
  }

  return (
    <AppDialog
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : close())}
      title={t("app.editor.preview.title")}
      description={t("app.editor.preview.lead")}
      size="xl"
    >
      <div className="space-y-4 px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {sides.length > 1 ? (
            <div
              role="tablist"
              aria-label={t("app.editor.preview.sides")}
              className="inline-flex rounded-lg border border-line bg-surface p-0.5"
            >
              {sides.map(({ side }) => (
                <button
                  key={side}
                  type="button"
                  role="tab"
                  aria-selected={tab === side}
                  onClick={() => setTab(side)}
                  className={cn(
                    "h-8 rounded-md px-3.5 text-sm font-semibold transition-colors",
                    tab === side ? "bg-paper text-ink shadow-sm" : "text-ink-soft hover:text-ink",
                  )}
                >
                  {t(
                    side === "certificate" ? "app.editor.preview.front" : "app.editor.preview.back",
                  )}
                </button>
              ))}
            </div>
          ) : (
            <span />
          )}
          <div
            role="tablist"
            aria-label={t("app.editor.preview.modeLabel")}
            className="inline-flex rounded-lg border border-line bg-surface p-0.5"
          >
            {(["full", "print"] as const).map((nextMode) => (
              <button
                key={nextMode}
                type="button"
                role="tab"
                aria-selected={mode === nextMode}
                onClick={() => setMode(nextMode)}
                className={cn(
                  "h-8 rounded-md px-3 text-xs font-semibold transition-colors",
                  mode === nextMode
                    ? "bg-paper text-ink shadow-sm"
                    : "text-ink-soft hover:text-ink",
                )}
              >
                {t(
                  nextMode === "full"
                    ? "app.editor.preview.modeFull"
                    : "app.editor.preview.modePrint",
                )}
              </button>
            ))}
          </div>
        </div>

        {overflow.length > 0 && (
          <p
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-ink"
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
            {t("app.editor.preview.overflow", { layers: overflow.join(", ") })}
          </p>
        )}

        <div className="grid min-h-64 place-items-center rounded-xl bg-surface p-3 sm:p-5">
          {current ? (
            <Image
              key={current.side}
              src={current.src}
              alt={t("app.editor.preview.alt", { name: template.name })}
              width={current.width}
              height={current.height}
              unoptimized
              className="h-auto max-h-[62dvh] w-auto max-w-full rounded-md border border-line bg-paper shadow-[0_12px_32px_-16px_rgb(14_42_71/0.35)]"
            />
          ) : (
            <div
              role="status"
              className="grid w-full max-w-3xl place-items-center rounded-md border border-dashed border-line bg-paper text-sm text-ink-soft"
              style={{ aspectRatio: aspect ? `${aspect.width} / ${aspect.height}` : "1.414 / 1" }}
            >
              {preview.status === "failed" ? (
                <span className="flex items-center gap-2 text-danger">
                  <AlertTriangle className="size-4" aria-hidden="true" />
                  {t("app.editor.preview.failed")}
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <Loader2
                    className="size-4 animate-spin motion-reduce:animate-none"
                    aria-hidden="true"
                  />
                  {t("app.editor.preview.rendering")}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-1 text-xs text-ink-soft sm:flex-row sm:items-center sm:justify-between">
          <p>
            {t("app.editor.preview.sample", {
              name: previewTexts.name?.trim() || PREVIEW_SAMPLE.name,
            })}
          </p>
          {facts.length > 0 && <p className="font-medium">{facts.join(" · ")}</p>}
        </div>
      </div>

      <div className={dialogFooter}>
        {current && (
          <a
            href={current.src}
            download={`pratinjau-${current.side}.jpg`}
            className={buttonStyles({ variant: "secondary", size: "sm" })}
          >
            <Download aria-hidden="true" />
            {t("app.editor.preview.download")}
          </a>
        )}
        <button type="button" onClick={close} className={buttonStyles({ size: "sm" })}>
          {t("common.close")}
        </button>
      </div>
    </AppDialog>
  );
}
