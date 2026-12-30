"use client";

import type { Route } from "next";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { ConfirmDialog } from "@/components/app/ConfirmDialog";
import { CanvasEditor } from "@/features/templates/components/configure/CanvasEditor";
import { ConfigureSidebar } from "@/features/templates/components/configure/ConfigureSidebar";
import { registerCertificateFonts } from "@/lib/render/certificate-fonts";
import { useConfigurePage } from "@/features/templates/hooks/useConfigurePage";
import { usePrintCalibration } from "@/features/templates/hooks/usePrintCalibration";
import { getTemplateImageUrl, getTemplateScoreImageUrl } from "../../service";
import type { PreviewSideInput } from "../../hooks/useTemplatePreview";
import { TemplateEditorHeader, type TemplateEditorLabels } from "./TemplateEditorHeader";
import { TemplatePreviewDialog } from "./TemplatePreviewDialog";

interface TemplateEditorProps {
  slug: string;
  tenantCode?: string;
  templateId: string;
  /** The template list: back button and destination after saving. */
  exitHref: Route;
  labels: TemplateEditorLabels;
}

/**
 * The layout editor of one template (text, photo and QR layers on the design), full screen with
 * the app's own top bar. The canvas and layer panels are the existing editor parts; the preview uses the issuing renderer.
 */
export function TemplateEditor({
  slug,
  tenantCode,
  templateId,
  exitHref,
  labels,
}: TemplateEditorProps) {
  const router = useRouter();
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);
  // The canvas shows layer text as HTML: give it the certificate fonts (this layout loads none).
  useEffect(() => registerCertificateFonts(), []);
  const {
    template,
    loading,
    saving,
    templateImageUrl,
    templateImageDimensions,
    configMode,
    setConfigMode,
    textLayers,
    selectedLayerId,
    setSelectedLayerId,
    renamingLayerId,
    setRenamingLayerId,
    renameValue,
    setRenameValue,
    selectedLayer,
    photoLayers,
    selectedPhotoLayerId,
    setSelectedPhotoLayerId,
    uploadingPhoto,
    qrLayers,
    selectedQRLayerId,
    setSelectedQRLayerId,
    previewTexts,
    setPreviewTexts,
    richTextSelection,
    setRichTextSelection,
    canvasRef,
    canvasScale,
    isDesktop,
    isTablet,
    previewModalOpen,
    setPreviewModalOpen,
    imagesLoaded,
    handleLayerPointerDown,
    handleResizePointerDown,
    handleQRResizePointerDown,
    handlePhotoLayerMouseDown,
    handleQRLayerMouseDown,
    snapGuides,
    updateLayer,
    addTextLayer,
    duplicateLayer,
    deleteLayer,
    centerLayer,
    toggleLayerVisibility,
    handlePhotoUpload,
    updatePhotoLayer,
    deletePhotoLayer,
    addQRCodeLayer,
    ensureCheckNumberBelowQR,
    hasCheckNumberLayer,
    updateQRLayer,
    deleteQRLayer,
    handleSave,
    handleExportLayout,
    handleImportLayout,
    handleUndo,
    handleRedo,
    canUndo,
    canRedo,
    isDirty,
    justSaved,
    handleLayerDoubleClick,
    handleRenameSubmit,
    certificateTextLayers,
    scoreTextLayers,
    certificatePhotoLayers,
    scorePhotoLayers,
    certificateQRLayers,
    scoreQRLayers,
    certificateImageDimensions,
    printSettings,
    setPrintSettings,
    numberingConfig,
    setNumberingConfig,
    t,
  } = useConfigurePage({ templateId, exitHref });
  const calibration = usePrintCalibration({
    template: template ?? null,
    textLayers: certificateTextLayers,
    photoLayers: certificatePhotoLayers,
    qrLayers: certificateQRLayers,
    previewTexts,
    settings: printSettings,
    t,
  });

  if (loading || !template) {
    return (
      <div className="grid min-h-dvh place-items-center bg-surface" role="status">
        <p className="flex items-center gap-2 text-ink-soft">
          <Loader2 className="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          {labels.loading}
        </p>
      </div>
    );
  }

  // Both sides, drawn by the issuing renderer in the preview (whatever side is being edited).
  const frontImage = getTemplateImageUrl(template);
  const backImage = template.is_dual_template
    ? (getTemplateScoreImageUrl(template) ?? template.score_image_url ?? null)
    : null;
  const previewSides: PreviewSideInput[] = [
    ...(frontImage
      ? [
          {
            side: "certificate" as const,
            imageUrl: frontImage,
            textLayers: certificateTextLayers,
            photoLayers: certificatePhotoLayers,
            qrLayers: certificateQRLayers,
            lineLayers: template.layout_config?.certificate?.lineLayers,
          },
        ]
      : []),
    ...(backImage
      ? [
          {
            side: "score" as const,
            imageUrl: backImage,
            textLayers: scoreTextLayers,
            photoLayers: scorePhotoLayers,
            qrLayers: scoreQRLayers,
            lineLayers: template.layout_config?.score?.lineLayers,
          },
        ]
      : []),
  ];

  return (
    <div className="min-h-dvh overflow-x-clip bg-surface text-ink">
      <TemplateEditorHeader
        slug={slug}
        templateId={templateId}
        templateName={template.name}
        saving={saving}
        isDirty={isDirty}
        justSaved={justSaved}
        canUndo={canUndo}
        canRedo={canRedo}
        labels={labels}
        onBack={() => {
          if (isDirty) setConfirmLeaveOpen(true);
          else router.push(exitHref);
        }}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onExportLayout={handleExportLayout}
        onImportLayout={handleImportLayout}
        onPreview={() => setPreviewModalOpen(true)}
        onSave={() => void handleSave()}
      />

      <main id="konten" className="pt-14 sm:pt-16">
        <div className="mx-auto w-full max-w-[96rem] px-3 py-4 sm:px-4 md:px-6 md:py-6">
          <div className="flex flex-col gap-3 sm:gap-4 lg:h-[calc(100dvh-7rem)] lg:min-h-[460px] lg:flex-row lg:items-stretch">
            {/* Canvas Editor */}
            <div className="order-1 lg:order-1 lg:w-2/3 lg:min-w-0 lg:flex-1 lg:self-stretch fixed lg:static top-14 sm:top-16 left-0 right-0 lg:left-auto lg:right-auto z-20 lg:z-auto bg-surface lg:bg-transparent pb-3 lg:pb-0 shadow-md lg:shadow-none overflow-hidden lg:overflow-visible px-3 sm:px-4 md:px-6 lg:px-0 pt-2 lg:pt-0 rounded-b-2xl lg:rounded-none">
              <CanvasEditor
                template={template}
                templateImageUrl={templateImageUrl}
                templateImageDimensions={templateImageDimensions}
                textLayers={textLayers}
                photoLayers={photoLayers}
                qrLayers={qrLayers}
                selectedLayerId={selectedLayerId}
                selectedPhotoLayerId={selectedPhotoLayerId}
                selectedQRLayerId={selectedQRLayerId}
                canvasRef={canvasRef}
                canvasScale={canvasScale}
                isDesktop={isDesktop}
                isTablet={isTablet}
                configMode={configMode}
                imagesLoaded={imagesLoaded}
                previewTexts={previewTexts}
                setSelectedLayerId={setSelectedLayerId}
                setSelectedPhotoLayerId={setSelectedPhotoLayerId}
                setSelectedQRLayerId={setSelectedQRLayerId}
                handleLayerPointerDown={handleLayerPointerDown}
                handleResizePointerDown={handleResizePointerDown}
                handleQRResizePointerDown={handleQRResizePointerDown}
                handlePhotoLayerMouseDown={handlePhotoLayerMouseDown}
                handleQRLayerMouseDown={handleQRLayerMouseDown}
                snapGuides={snapGuides}
              />
            </div>

            {/* Configuration Panel Sidebar */}
            <ConfigureSidebar
              template={template}
              templateImageDimensions={templateImageDimensions}
              configMode={configMode}
              setConfigMode={setConfigMode}
              isDesktop={isDesktop}
              textLayers={textLayers}
              selectedLayerId={selectedLayerId}
              renamingLayerId={renamingLayerId}
              renameValue={renameValue}
              selectedLayer={selectedLayer}
              setSelectedLayerId={setSelectedLayerId}
              setRenamingLayerId={setRenamingLayerId}
              setRenameValue={setRenameValue}
              addTextLayer={addTextLayer}
              duplicateLayer={duplicateLayer}
              deleteLayer={deleteLayer}
              toggleLayerVisibility={toggleLayerVisibility}
              handleLayerDoubleClick={handleLayerDoubleClick}
              handleRenameSubmit={handleRenameSubmit}
              richTextSelection={richTextSelection}
              setRichTextSelection={setRichTextSelection}
              updateLayer={updateLayer}
              setPreviewTexts={setPreviewTexts}
              photoLayers={photoLayers}
              selectedPhotoLayerId={selectedPhotoLayerId}
              setSelectedPhotoLayerId={setSelectedPhotoLayerId}
              uploadingPhoto={uploadingPhoto}
              handlePhotoUpload={handlePhotoUpload}
              updatePhotoLayer={updatePhotoLayer}
              deletePhotoLayer={deletePhotoLayer}
              qrLayers={qrLayers}
              selectedQRLayerId={selectedQRLayerId}
              setSelectedQRLayerId={setSelectedQRLayerId}
              addQRCodeLayer={addQRCodeLayer}
              ensureCheckNumberBelowQR={ensureCheckNumberBelowQR}
              hasCheckNumberLayer={hasCheckNumberLayer}
              updateQRLayer={updateQRLayer}
              deleteQRLayer={deleteQRLayer}
              centerLayer={centerLayer}
              print={{
                settings: printSettings,
                onChange: setPrintSettings,
                onCalibration: () => void calibration.download(),
                calibrating: calibration.busy,
              }}
              numbering={{
                value: numberingConfig,
                tenantCode,
                onChange: setNumberingConfig,
              }}
              t={t}
            />
          </div>
        </div>
      </main>

      <TemplatePreviewDialog
        open={previewModalOpen}
        onOpenChange={setPreviewModalOpen}
        template={{
          id: template.id,
          name: template.name,
          category: template.category ?? null,
          orientation: template.orientation ?? null,
        }}
        sides={previewSides}
        previewTexts={previewTexts}
        aspect={certificateImageDimensions}
        printSettings={printSettings}
      />
      <ConfirmDialog
        open={confirmLeaveOpen}
        onOpenChange={setConfirmLeaveOpen}
        title={labels.leaveTitle}
        body={labels.leaveBody}
        confirmLabel={labels.leaveConfirm}
        onConfirm={async () => {
          router.push(exitHref);
          return true;
        }}
      />
    </div>
  );
}
