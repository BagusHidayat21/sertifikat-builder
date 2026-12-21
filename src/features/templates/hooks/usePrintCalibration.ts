"use client";

import { useState } from "react";
import { toast } from "sonner";
import { buildSideRenderParams } from "@/lib/render/build-render-params";
import { resolvePrintSettings } from "@/lib/render/print-mode";
import { saveBytes } from "@/lib/utils/download-file";
import { certificateOrigin } from "@/lib/utils/site-url";
import {
  type PhotoLayerConfig,
  type PrintSettings,
  type QRCodeLayerConfig,
  usesLegacyAdjustments,
} from "@/types/template-layout";
import { buildPreviewValues } from "../preview-sample";
import { formatIsoDateInTimeZone } from "@/lib/i18n/format";
import { getBrowserTimeZone } from "@/lib/i18n/timezone";
import { getTemplateImageUrl } from "../service";
import type { Template } from "../types";
import type { TextLayer } from "./configure/types";

interface CalibrationInput {
  template: Template | null;
  textLayers: TextLayer[];
  photoLayers: PhotoLayerConfig[];
  qrLayers: QRCodeLayerConfig[];
  previewTexts: Record<string, string>;
  /** The settings as edited, saved or not: the test page shows what printing would do now. */
  settings: PrintSettings;
  t: (key: string) => string;
}

function todayInJakarta(): string {
  return formatIsoDateInTimeZone(new Date(), getBrowserTimeZone());
}

/**
 * A one-sheet test for printing on pre-printed paper: the front's print version with sample values,
 * plus crosshairs and millimetre rulers, with the offset being edited applied.
 */
export function usePrintCalibration(input: CalibrationInput) {
  const [busy, setBusy] = useState(false);

  async function download() {
    const { template } = input;
    const imageUrl = template ? getTemplateImageUrl(template) : null;
    if (!template || !imageUrl || busy) return;
    setBusy(true);
    try {
      const layout = template.layout_config ?? null;
      const verifyUrl = `${certificateOrigin()}/cek/CONTOH`;
      const values = buildPreviewValues({
        layers: input.textLayers,
        previewTexts: input.previewTexts,
        today: todayInJakarta(),
        verifyUrl,
      });
      const params = buildSideRenderParams({
        side: "certificate",
        templateId: template.id,
        templateName: template.name,
        templateImageUrl: imageUrl,
        textLayers: input.textLayers,
        photoLayers: input.photoLayers,
        qrLayers: input.qrLayers,
        lineLayers: layout?.certificate?.lineLayers,
        values,
        verifyUrl,
        legacyAdjustments: usesLegacyAdjustments(layout),
      });
      const settings = resolvePrintSettings(input.settings);
      const { renderCertificatePdf } = await import("@/lib/render/pdf/certificate-pdf");
      const bytes = await renderCertificatePdf(
        [
          {
            ...params,
            background: layout?.pdfBackground?.certificate ?? null,
            page: layout?.page,
            backgroundLayer: settings.background.certificate,
            print: settings,
          },
        ],
        { title: `Uji kalibrasi - ${template.name}` },
        { mode: "print", calibration: true },
      );
      saveBytes(bytes, "uji-kalibrasi-cetak.pdf");
    } catch (error) {
      console.error("[print] Calibration page failed:", error);
      toast.error(input.t("app.editor.print.calibrationFailed"));
    } finally {
      setBusy(false);
    }
  }

  return { busy, download };
}
