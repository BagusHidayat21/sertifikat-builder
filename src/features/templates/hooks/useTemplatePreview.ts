"use client";

import { useEffect, useState } from "react";
import { formatIsoDateInTimeZone } from "@/lib/i18n/format";
import { getBrowserTimeZone } from "@/lib/i18n/timezone";
import {
  buildSideRenderParams,
  type CertificateSide,
  type RenderValues,
} from "@/lib/render/build-render-params";
import { renderCertificate } from "@/lib/render/certificate-render";
import { resolvePrintSettings, type RenderMode } from "@/lib/render/print-mode";
import { filterPhotoLayers } from "@/lib/render/utils/template-asset-url";
import { certificateOrigin } from "@/lib/utils/site-url";
import type {
  LineLayerConfig,
  PhotoLayerConfig,
  PrintSettings,
  QRCodeLayerConfig,
} from "@/types/template-layout";
import { buildPreviewValues } from "../preview-sample";
import type { TextLayer } from "./configure/types";

export interface PreviewSideInput {
  side: CertificateSide;
  imageUrl: string;
  textLayers: TextLayer[];
  photoLayers: PhotoLayerConfig[];
  qrLayers: QRCodeLayerConfig[];
  lineLayers?: LineLayerConfig[];
}

export interface RenderedSide {
  side: CertificateSide;
  src: string;
  width: number;
  height: number;
  /** Ids of text layers wider than their box. */
  overflow: string[];
  /** Ids of single-line fitted layers that hit minimum font size and were truncated with ellipsis. */
  truncated: string[];
}

type PreviewState =
  | { status: "idle" | "rendering" }
  | { status: "ready"; sides: RenderedSide[] }
  | { status: "failed" };

interface UseTemplatePreviewOptions {
  open: boolean;
  templateId: string;
  templateName: string;
  sides: PreviewSideInput[];
  previewTexts: Record<string, string>;
  /** Real values to draw instead of the sample ones (e.g. the first recipient of an issue). */
  values?: RenderValues;
  /** Changes when `values` are another person's: the preview is drawn again for them. */
  revision?: string | number;
  /** Layouts saved before version 1.1 need the renderer's built-in nudges (default). */
  legacyAdjustments?: boolean;
  /** Preview mode: `"full"` (default) or `"print"` (blank paper without preprinted layers). */
  mode?: RenderMode;
  /** Template print settings used when `mode === "print"`. */
  printSettings?: PrintSettings;
}

function todayInJakarta(): string {
  return formatIsoDateInTimeZone(new Date(), getBrowserTimeZone());
}

/**
 * Draws the template exactly as an issued certificate would be drawn (same renderer as
 * issuing), with sample values. Runs each time the preview opens, so it reflects unsaved edits.
 */
export function useTemplatePreview({
  open,
  templateId,
  templateName,
  sides,
  previewTexts,
  values: given,
  revision = 0,
  legacyAdjustments,
  mode = "full",
  printSettings,
}: UseTemplatePreviewOptions): PreviewState {
  const runKey = open ? `${templateId}:${mode}:${revision}` : null;
  const [result, setResult] = useState<{ key: string; state: PreviewState } | null>(null);

  useEffect(() => {
    if (!open || !runKey) return;
    let cancelled = false;

    const verifyUrl =
      given?.numberingVars.verify_url || `${certificateOrigin()}/cek/CERT-2026-0001`;
    const values =
      given ??
      buildPreviewValues({
        layers: sides.flatMap((side) => side.textLayers),
        previewTexts,
        today: todayInJakarta(),
        verifyUrl,
      });
    const print = mode === "print" ? resolvePrintSettings(printSettings) : null;

    Promise.all(
      sides.map(async (input): Promise<RenderedSide> => {
        const photoLayers =
          mode === "print" ? filterPhotoLayers(input.photoLayers, false) : input.photoLayers;
        const { canvas, boxes } = await renderCertificate(
          buildSideRenderParams({
            side: input.side,
            templateId,
            templateName,
            templateImageUrl: input.imageUrl,
            textLayers: input.textLayers,
            photoLayers,
            qrLayers: input.qrLayers,
            lineLayers: input.lineLayers,
            values,
            verifyUrl,
            legacyAdjustments,
          }),
          print
            ? {
                mode: "print",
                ink: print.forceMonochrome ? "#000000" : undefined,
                backgroundLayer: print.background[input.side],
              }
            : undefined,
        );
        return {
          side: input.side,
          src: canvas.toDataURL("image/jpeg", 0.88),
          width: canvas.width,
          height: canvas.height,
          overflow: boxes.filter((box) => box.kind === "text" && box.overflow).map((box) => box.id),
          truncated: boxes
            .filter((box) => box.kind === "text" && box.truncated)
            .map((box) => box.id),
        };
      }),
    )
      .then((rendered) => {
        if (!cancelled) setResult({ key: runKey, state: { status: "ready", sides: rendered } });
      })
      .catch((error: unknown) => {
        console.error("[template-preview] Rendering failed:", error);
        if (!cancelled) setResult({ key: runKey, state: { status: "failed" } });
      });

    return () => {
      cancelled = true;
    };
    // Render once per opening (edits cannot happen while the dialog covers the editor), and again
    // when another person's values are shown.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, runKey]);

  if (!open || !runKey) return { status: "idle" };
  return result && result.key === runKey ? result.state : { status: "rendering" };
}
