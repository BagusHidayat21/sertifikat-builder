"use client";

import { useCallback } from "react";
import { toast } from "sonner";
import { STANDARD_CANVAS_HEIGHT, STANDARD_CANVAS_WIDTH } from "@/lib/constants/canvas";
import { saveBlob } from "@/lib/utils/download-file";
import type {
  NumberingConfig,
  PhotoLayerConfig,
  PrintSettings,
  QRCodeLayerConfig,
  TemplateLayoutConfig,
  TextLayerConfig,
} from "@/types/template-layout";
import { layoutJsonFileName, parseLayoutJson } from "../../layout-io";
import { saveTemplateLayout } from "@/features/templates";
import type { Template } from "../../types";
import type { TextLayer } from "./types";
import { stripTextAlignForIds } from "./useConfigureLoader";
import {
  buildDefaultCertLayers,
  buildDefaultQRLayers,
  findMissingRequiredFields,
  normalizeLayers,
} from "./utils";

type Dimensions = { width: number; height: number };

interface UseConfigurePersistenceOptions {
  template: Template | null;
  existingLayoutRef: React.RefObject<TemplateLayoutConfig | null>;
  certificateImageDimensions: Dimensions | null;
  scoreImageDimensions: Dimensions | null;
  certificateTextLayers: TextLayer[];
  scoreTextLayers: TextLayer[];
  certificatePhotoLayers: PhotoLayerConfig[];
  scorePhotoLayers: PhotoLayerConfig[];
  certificateQRLayers: QRCodeLayerConfig[];
  scoreQRLayers: QRCodeLayerConfig[];
  printSettings: PrintSettings;
  numberingConfig: NumberingConfig | null;
  setSaving: React.Dispatch<React.SetStateAction<boolean>>;
  setCertificateTextLayers: React.Dispatch<React.SetStateAction<TextLayer[]>>;
  setScoreTextLayers: React.Dispatch<React.SetStateAction<TextLayer[]>>;
  setCertificatePhotoLayers: React.Dispatch<React.SetStateAction<PhotoLayerConfig[]>>;
  setScorePhotoLayers: React.Dispatch<React.SetStateAction<PhotoLayerConfig[]>>;
  setCertificateQRLayers: React.Dispatch<React.SetStateAction<QRCodeLayerConfig[]>>;
  setScoreQRLayers: React.Dispatch<React.SetStateAction<QRCodeLayerConfig[]>>;
  setSelectedLayerId: React.Dispatch<React.SetStateAction<string | null>>;
  setPrintSettings: React.Dispatch<React.SetStateAction<PrintSettings>>;
  setNumberingConfig: React.Dispatch<React.SetStateAction<NumberingConfig | null>>;
  clearPendingPhotoUploads: () => void;
  markSaved: () => void;
  markUnsaved: () => void;
  t: (key: string) => string;
}

/**
 * Handles serializing, saving, exporting, importing, and resetting template layout configuration.
 */
export function useConfigurePersistence({
  template,
  existingLayoutRef,
  certificateImageDimensions,
  scoreImageDimensions,
  certificateTextLayers,
  scoreTextLayers,
  certificatePhotoLayers,
  scorePhotoLayers,
  certificateQRLayers,
  scoreQRLayers,
  printSettings,
  numberingConfig,
  setSaving,
  setCertificateTextLayers,
  setScoreTextLayers,
  setCertificatePhotoLayers,
  setScorePhotoLayers,
  setCertificateQRLayers,
  setScoreQRLayers,
  setSelectedLayerId,
  setPrintSettings,
  setNumberingConfig,
  clearPendingPhotoUploads,
  markSaved,
  markUnsaved,
  t,
}: UseConfigurePersistenceOptions) {
  const initializeDefaultCertificateLayers = useCallback(() => {
    const layers = buildDefaultCertLayers(STANDARD_CANVAS_WIDTH, STANDARD_CANVAS_HEIGHT);
    setCertificateTextLayers(layers as TextLayer[]);
    setCertificateQRLayers(buildDefaultQRLayers(STANDARD_CANVAS_WIDTH, STANDARD_CANVAS_HEIGHT));
    if (layers.length) setSelectedLayerId(layers[0].id);
  }, [setCertificateTextLayers, setCertificateQRLayers, setSelectedLayerId]);

  const buildLayoutConfig = useCallback((): TemplateLayoutConfig | null => {
    if (!template) return null;
    const cleanLayerForSave = (l: TextLayer, stripAlign: boolean): TextLayerConfig => {
      const clean: TextLayer = { ...l };
      delete clean.isDragging;
      delete clean.isEditing;
      if (stripAlign) delete clean.textAlign;
      return clean;
    };
    const existing = existingLayoutRef.current;
    const layoutConfig: TemplateLayoutConfig = {
      certificate: {
        textLayers: certificateTextLayers.map((l) =>
          cleanLayerForSave(l, l.id === "certificate_no" || l.id === "issue_date"),
        ),
        photoLayers: certificatePhotoLayers,
        qrLayers: certificateQRLayers,
        // Lines are not drawn in this editor: keep the ones the template has.
        ...(existing?.certificate?.lineLayers
          ? { lineLayers: existing.certificate.lineLayers }
          : {}),
      },
      canvas: { width: STANDARD_CANVAS_WIDTH, height: STANDARD_CANVAS_HEIGHT },
      // Keep the template's own version: 1.1 layouts carry explicit nudges, and writing "1.0" back
      // would switch the renderer's built-in position adjustments on again.
      version: existing?.version ?? "1.0",
      lastSavedAt: new Date().toISOString(),
      // Certificate numbering: null removes it so issuing falls back to the per-tenant default.
      ...(numberingConfig?.certificateNo?.trim() && numberingConfig?.sequenceKey?.trim()
        ? {
            numbering: {
              ...numberingConfig,
              certificateNo: numberingConfig.certificateNo.trim(),
              sequenceKey: numberingConfig.sequenceKey.trim(),
            },
          }
        : {}),
      ...(existing?.pdfBackground ? { pdfBackground: existing.pdfBackground } : {}),
      ...(existing?.computed ? { computed: existing.computed } : {}),
      ...(existing?.dateVariables ? { dateVariables: existing.dateVariables } : {}),
      ...(existing?.issueDateFrom ? { issueDateFrom: existing.issueDateFrom } : {}),
      ...(existing?.defaultValidity ? { defaultValidity: existing.defaultValidity } : {}),
      ...(existing?.page ? { page: existing.page } : {}),
      ...(Object.keys(printSettings).length > 0 ? { print: printSettings } : {}),
    };
    if (template.is_dual_template) {
      layoutConfig.score = {
        textLayers: scoreTextLayers.map((l) => cleanLayerForSave(l, l.id === "issue_date")),
        photoLayers: scorePhotoLayers,
        qrLayers: scoreQRLayers,
        ...(existing?.score?.lineLayers ? { lineLayers: existing.score.lineLayers } : {}),
      };
    }
    return layoutConfig;
  }, [
    template,
    existingLayoutRef,
    certificateTextLayers,
    scoreTextLayers,
    certificatePhotoLayers,
    scorePhotoLayers,
    certificateQRLayers,
    scoreQRLayers,
    printSettings,
    numberingConfig,
  ]);

  const handleSave = useCallback(async () => {
    if (!template) return;
    const missing = findMissingRequiredFields(certificateTextLayers, {
      issueDateFrom: existingLayoutRef.current?.issueDateFrom,
    });
    if (missing.length) {
      toast.error(t("configure.missingRequiredFields").replace("{fields}", missing.join(", ")));
      return;
    }
    const layoutConfig = buildLayoutConfig();
    if (!layoutConfig) return;
    setSaving(true);
    try {
      await saveTemplateLayout(template.id, layoutConfig);
      clearPendingPhotoUploads();
      markSaved();
      toast.success(t("configure.saveSuccess"));
    } catch {
      toast.error(t("configure.saveFailed"));
    } finally {
      setSaving(false);
    }
  }, [
    template,
    existingLayoutRef,
    certificateTextLayers,
    buildLayoutConfig,
    clearPendingPhotoUploads,
    markSaved,
    t,
    setSaving,
  ]);

  const handleExportLayout = useCallback(() => {
    const layoutConfig = buildLayoutConfig();
    if (!template || !layoutConfig) return;
    const blob = new Blob([`${JSON.stringify(layoutConfig, null, 2)}\n`], {
      type: "application/json",
    });
    saveBlob(blob, layoutJsonFileName(template.name));
    toast.success(t("app.editor.exportSuccess"));
  }, [buildLayoutConfig, template, t]);

  const handleImportLayout = useCallback(
    (rawJson: string) => {
      const parsed = parseLayoutJson(rawJson);
      if (!parsed.ok) {
        toast.error(
          t(
            parsed.error === "invalidJson"
              ? "app.editor.importInvalidJson"
              : "app.editor.importInvalidLayout",
          ),
        );
        return;
      }

      const imported = parsed.layout;
      const merged: TemplateLayoutConfig = {
        ...imported,
        pdfBackground: imported.pdfBackground ?? existingLayoutRef.current?.pdfBackground,
      };
      existingLayoutRef.current = merged;

      const frontDims = certificateImageDimensions ?? {
        width: STANDARD_CANVAS_WIDTH,
        height: STANDARD_CANVAS_HEIGHT,
      };
      const frontText = stripTextAlignForIds(
        normalizeLayers((merged.certificate?.textLayers ?? []) as TextLayer[], frontDims),
        ["certificate_no", "issue_date"],
      );

      setCertificateTextLayers(frontText);
      setCertificatePhotoLayers(merged.certificate?.photoLayers ?? []);
      setCertificateQRLayers(merged.certificate?.qrLayers ?? []);
      setPrintSettings(merged.print ?? {});
      setNumberingConfig(merged.numbering ?? null);

      if (template?.is_dual_template && merged.score) {
        const backDims = scoreImageDimensions ?? frontDims;
        const backText = stripTextAlignForIds(
          normalizeLayers((merged.score.textLayers ?? []) as TextLayer[], backDims),
          ["issue_date"],
        );
        setScoreTextLayers(backText);
        setScorePhotoLayers(merged.score.photoLayers ?? []);
        setScoreQRLayers(merged.score.qrLayers ?? []);
      }

      markUnsaved();
      toast.success(t("app.editor.importSuccess"));
    },
    [
      template?.is_dual_template,
      existingLayoutRef,
      certificateImageDimensions,
      scoreImageDimensions,
      setCertificateTextLayers,
      setCertificatePhotoLayers,
      setCertificateQRLayers,
      setScoreTextLayers,
      setScorePhotoLayers,
      setScoreQRLayers,
      setPrintSettings,
      setNumberingConfig,
      markUnsaved,
      t,
    ],
  );

  return {
    initializeDefaultCertificateLayers,
    handleSave,
    handleExportLayout,
    handleImportLayout,
  };
}
