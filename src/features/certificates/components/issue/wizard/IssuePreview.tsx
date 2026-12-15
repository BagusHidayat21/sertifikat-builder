"use client";

import Image from "next/image";
import { AlertTriangle, Loader2, ZoomIn } from "lucide-react";
import { useMemo, useState } from "react";
import { ImageLightbox } from "@/components/app/ImageLightbox";
import { useLanguage } from "@/contexts/language";
import {
  getTemplateImageUrl,
  getTemplateScoreImageUrl,
  type PreviewSideInput,
  useTemplatePreview,
} from "@/features/templates";
import type { RenderValues } from "@/lib/render/build-render-params";
import type { RenderMode } from "@/lib/render/print-mode";
import { filterPhotoLayers } from "@/lib/render/utils/template-asset-url";
import { cn } from "@/lib/utils";
import { usesLegacyAdjustments } from "@/types/template-layout";
import type { IssueAnswers } from "../../../issue-params";

/** One certificate of the issue, drawn by the issuing renderer before anything is saved. */
export function IssuePreview({
  answers,
  values,
  revision,
}: {
  answers: IssueAnswers;
  values: RenderValues | null;
  /** Changes with the person shown, so their certificate is drawn. */
  revision: string;
}) {
  const { t } = useLanguage();
  const [tab, setTab] = useState<"certificate" | "score">("certificate");
  const [mode, setMode] = useState<RenderMode>("full");
  const [enlarged, setEnlarged] = useState(false);
  const { template, includeSignatures = true } = answers;
  const layout = template.layout_config ?? null;

  const sides = useMemo(() => {
    const list: PreviewSideInput[] = [];
    const front = getTemplateImageUrl(template);
    if (front && layout?.certificate) {
      list.push({
        side: "certificate",
        imageUrl: front,
        textLayers: layout.certificate.textLayers,
        photoLayers: filterPhotoLayers(layout.certificate.photoLayers, includeSignatures),
        qrLayers: layout.certificate.qrLayers ?? [],
        lineLayers: layout.certificate.lineLayers,
      });
    }
    const back = template.is_dual_template
      ? (getTemplateScoreImageUrl(template) ?? template.score_image_url ?? null)
      : null;
    if (back && layout?.score) {
      list.push({
        side: "score",
        imageUrl: back,
        textLayers: layout.score.textLayers,
        photoLayers: filterPhotoLayers(layout.score.photoLayers, includeSignatures),
        qrLayers: layout.score.qrLayers ?? [],
        lineLayers: layout.score.lineLayers,
      });
    }
    return list;
  }, [template, layout, includeSignatures]);

  const preview = useTemplatePreview({
    open: Boolean(values),
    templateId: template.id,
    templateName: template.name,
    sides,
    previewTexts: {},
    values: values ?? undefined,
    revision,
    legacyAdjustments: usesLegacyAdjustments(layout),
    mode,
    printSettings: layout?.print,
  });
  const rendered = preview.status === "ready" ? preview.sides : [];
  const current = rendered.find((side) => side.side === tab) ?? rendered[0];

  return (
    <div className="space-y-2.5">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        {sides.length > 1 && (
          <div
            role="tablist"
            className="grid w-full grid-cols-2 rounded-lg border border-line bg-surface p-0.5 sm:inline-flex sm:w-auto"
          >
            {sides.map(({ side }) => (
              <button
                key={side}
                type="button"
                role="tab"
                aria-selected={tab === side}
                onClick={() => setTab(side)}
                className={cn(
                  "h-8 rounded-md px-3 text-center text-sm font-semibold whitespace-nowrap transition-colors sm:h-7",
                  tab === side ? "bg-paper text-ink shadow-sm" : "text-ink-soft hover:text-ink",
                )}
              >
                {t(side === "certificate" ? "app.editor.preview.front" : "app.editor.preview.back")}
              </button>
            ))}
          </div>
        )}
        <div
          role="tablist"
          aria-label={t("app.editor.preview.modeLabel")}
          className="grid w-full grid-cols-2 rounded-lg border border-line bg-surface p-0.5 sm:ml-auto sm:inline-flex sm:w-auto"
        >
          {(["full", "print"] as const).map((nextMode) => (
            <button
              key={nextMode}
              type="button"
              role="tab"
              aria-selected={mode === nextMode}
              onClick={() => setMode(nextMode)}
              className={cn(
                "h-8 rounded-md px-2.5 text-center text-xs font-semibold whitespace-nowrap transition-colors sm:h-7",
                mode === nextMode ? "bg-paper text-ink shadow-sm" : "text-ink-soft hover:text-ink",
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
      <div className="grid min-h-56 place-items-center rounded-xl border border-line bg-surface p-3">
        {current ? (
          <button
            type="button"
            onClick={() => setEnlarged(true)}
            aria-label={t("app.lightbox.open")}
            className="group relative cursor-zoom-in rounded-[3px]"
          >
            <Image
              key={current.side}
              src={current.src}
              alt={t("app.issue.review.previewAlt", { name: values?.memberName ?? "" })}
              width={current.width}
              height={current.height}
              unoptimized
              className="h-auto max-h-[50dvh] w-auto max-w-full rounded-[3px] bg-paper shadow-[0_8px_24px_-12px_rgb(14_42_71/0.35)] transition-shadow group-hover:shadow-[0_12px_32px_-12px_rgb(14_42_71/0.5)]"
            />
            <span className="absolute inset-x-0 bottom-3 flex justify-center">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-ink/80 px-3 py-1.5 text-xs font-semibold text-paper opacity-90 shadow-sm backdrop-blur transition-opacity group-hover:opacity-100">
                <ZoomIn className="size-3.5" aria-hidden="true" />
                {t("app.lightbox.open")}
              </span>
            </span>
          </button>
        ) : !values ? (
          <p className="text-sm text-ink-soft">{t("app.issue.block.range")}</p>
        ) : preview.status === "failed" ? (
          <p className="flex items-center gap-2 text-sm text-danger">
            <AlertTriangle className="size-4" aria-hidden="true" />
            {t("app.editor.preview.failed")}
          </p>
        ) : (
          <p role="status" className="flex items-center gap-2 text-sm text-ink-soft">
            <Loader2
              className="size-4 animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
            {t("app.editor.preview.rendering")}
          </p>
        )}
      </div>
      {current && current.truncated.length > 0 && (
        <p className="flex items-start gap-2 text-xs text-ink">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden="true" />
          {t("app.issue.nameTruncated.preview")}
        </p>
      )}
      {current && current.overflow.length > 0 && (
        <p className="flex items-start gap-2 text-xs text-ink">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden="true" />
          {t("app.editor.preview.overflow", { layers: current.overflow.join(", ") })}
        </p>
      )}
      <p className="text-xs text-ink-soft">
        {t(mode === "print" ? "app.issue.review.previewNotePrint" : "app.issue.review.previewNote")}
      </p>
      <ImageLightbox
        open={enlarged}
        onOpenChange={setEnlarged}
        title={t("app.issue.review.previewAlt", { name: values?.memberName ?? "" })}
        sides={rendered.map((item) => ({
          label: t(
            item.side === "certificate" ? "app.editor.preview.front" : "app.editor.preview.back",
          ),
          src: item.src,
        }))}
        initialSide={Math.max(
          0,
          rendered.findIndex((item) => item.side === tab),
        )}
      />
    </div>
  );
}
