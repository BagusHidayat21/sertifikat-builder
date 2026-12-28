"use client";
import { useRef, useState } from "react";
import type { Route } from "next";
import { useRouter, useSearchParams } from "next/navigation";
import type {
  NumberingConfig,
  PrintSettings,
  TemplateLayoutConfig,
} from "@/types/template-layout";
import { useLanguage } from "@/contexts/language";

import { DUMMY_DATA, type TextLayer } from "./configure/types";
export type { TextLayer };
export { DUMMY_DATA };

import { useConfigureState } from "./configure/useConfigureState";
import { useTextLayers } from "./configure/useTextLayers";
import { usePhotoLayers } from "./configure/usePhotoLayers";
import { useQRLayers } from "./configure/useQRLayers";
import { useConfigureDrag } from "./configure/useConfigureDrag";
import { useConfigureHistory } from "./configure/useConfigureHistory";
import { useConfigureLoader } from "./configure/useConfigureLoader";
import { useConfigureCanvasScale } from "./configure/useConfigureCanvasScale";
import { useConfigurePersistence } from "./configure/useConfigurePersistence";
import { useConfigureShortcuts } from "./configure/useConfigureShortcuts";

interface ConfigurePageOptions {
  /** The template to edit; by default read from ?template=. */
  templateId?: string;
  /** Where to go after saving or when the template is missing. */
  exitHref?: Route;
}

export function useConfigurePage(options: ConfigurePageOptions = {}) {
  const { t } = useLanguage();
  const router = useRouter();
  const searchParams = useSearchParams();
  const templateId = options.templateId ?? searchParams?.get("template");
  const exitHref: Route = options.exitHref ?? "/dashboard";

  const baseState = useConfigureState();
  const {
    configMode,
    template,
    loading,
    setLoading,
    saving,
    setSaving,
    setTemplate,
    templateImageUrl,
    setTemplateImageUrl,
    templateImageDimensions,
    certificateImageDimensions,
    setCertificateImageDimensions,
    scoreImageDimensions,
    setScoreImageDimensions,
    canvasRef,
    canvasScale,
    setCanvasScale,
    isDesktop,
    setImagesLoaded,
  } = baseState;

  const textState = useTextLayers(configMode, templateImageDimensions, baseState.previewTexts, t);
  const {
    certificateTextLayers,
    setCertificateTextLayers,
    scoreTextLayers,
    setScoreTextLayers,
    textLayers,
    selectedLayerId,
    setSelectedLayerId,
    renamingLayerId,
    updateLayer,
    duplicateLayer,
    deleteLayer,
  } = textState;

  const photoState = usePhotoLayers(configMode, template, t);
  const {
    certificatePhotoLayers,
    scorePhotoLayers,
    photoLayers,
    setCertificatePhotoLayers,
    setScorePhotoLayers,
    selectedPhotoLayerId,
    updatePhotoLayer,
    deletePhotoLayer,
    clearPendingPhotoUploads,
  } = photoState;

  const qrState = useQRLayers(configMode, templateImageDimensions);
  const {
    certificateQRLayers,
    scoreQRLayers,
    qrLayers,
    setCertificateQRLayers,
    setScoreQRLayers,
    selectedQRLayerId,
    updateQRLayer,
    deleteQRLayer,
  } = qrState;

  const dragState = useConfigureDrag({
    configMode,
    canvasRef,
    canvasScale,
    templateImageDimensions,
    textLayers,
    photoLayers,
    qrLayers,
    setCertificateTextLayers,
    setScoreTextLayers,
    setCertificatePhotoLayers,
    setScorePhotoLayers,
    setCertificateQRLayers,
    setScoreQRLayers,
    setSelectedLayerId,
    setSelectedPhotoLayerId: photoState.setSelectedPhotoLayerId,
    setSelectedQRLayerId: qrState.setSelectedQRLayerId,
    updateQRLayer,
  });

  const existingLayoutRef = useRef<TemplateLayoutConfig | null>(null);
  const [printSettings, setPrintSettings] = useState<PrintSettings>({});
  const [numberingConfig, setNumberingConfig] = useState<NumberingConfig | null>(null);

  const { handleUndo, handleRedo, canUndo, canRedo, isDirty, justSaved, markSaved, markUnsaved } =
    useConfigureHistory({
      loading,
      template,
      snapshot: {
        certificateTextLayers,
        scoreTextLayers,
        certificatePhotoLayers,
        scorePhotoLayers,
        certificateQRLayers,
        scoreQRLayers,
        printSettings,
        numberingConfig,
      },
      setCertificateTextLayers,
      setScoreTextLayers,
      setCertificatePhotoLayers,
      setScorePhotoLayers,
      setCertificateQRLayers,
      setScoreQRLayers,
      setPrintSettings,
      setNumberingConfig,
    });

  useConfigureLoader({
    templateId,
    exitHref,
    router,
    t,
    template,
    existingLayoutRef,
    certificateImageDimensions,
    scoreImageDimensions,
    setLoading,
    setTemplate,
    setTemplateImageUrl,
    setCertificateImageDimensions,
    setScoreImageDimensions,
    setImagesLoaded,
    setPrintSettings,
    setNumberingConfig,
    setCertificateTextLayers,
    setScoreTextLayers,
    setCertificatePhotoLayers,
    setScorePhotoLayers,
    setCertificateQRLayers,
    setScoreQRLayers,
    setSelectedLayerId,
  });

  const { centerLayer } = useConfigureCanvasScale({
    template,
    templateImageUrl,
    textLayersCount: textLayers.length,
    templateImageDimensions,
    isDesktop,
    canvasRef,
    setCanvasScale,
    textLayers,
    photoLayers,
    qrLayers,
    updateLayer,
    updatePhotoLayer,
    updateQRLayer,
  });

  const {
    initializeDefaultCertificateLayers,
    handleSave,
    handleExportLayout,
    handleImportLayout,
  } = useConfigurePersistence({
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
  });

  useConfigureShortcuts({
    configMode,
    templateImageDimensions,
    textLayers,
    photoLayers,
    qrLayers,
    selectedLayerId,
    selectedPhotoLayerId,
    selectedQRLayerId,
    renamingLayerId,
    saving,
    setCertificateTextLayers,
    setScoreTextLayers,
    setCertificatePhotoLayers,
    setScorePhotoLayers,
    setCertificateQRLayers,
    setScoreQRLayers,
    deleteLayer,
    deletePhotoLayer,
    deleteQRLayer,
    duplicateLayer,
    handleSave,
    handleUndo,
    handleRedo,
  });

  return {
    ...baseState,
    ...textState,
    ...photoState,
    ...qrState,
    ...dragState,
    centerLayer,
    initializeDefaultCertificateLayers,
    handleSave,
    handleExportLayout,
    handleImportLayout,
    handleUndo,
    handleRedo,
    canUndo,
    canRedo,
    isDirty,
    justSaved,
    printSettings,
    setPrintSettings,
    numberingConfig,
    setNumberingConfig,
    t,
    router,
  };
}
