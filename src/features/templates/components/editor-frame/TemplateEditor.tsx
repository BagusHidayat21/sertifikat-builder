"use client";

import type { Route } from "next";
import Link from "next/link";
import { ArrowLeft, Eye, Loader2, Save } from "lucide-react";
import { useEffect } from "react";
import { CanvasEditor } from "@/features/templates/components/configure/CanvasEditor";
import { ConfigureSidebar } from "@/features/templates/components/configure/ConfigureSidebar";
import { buttonStyles } from "@/components/site/button-styles";
import { registerCertificateFonts } from "@/lib/render/certificate-fonts";
import { useConfigurePage } from "@/features/templates/hooks/useConfigurePage";
import { usePrintCalibration } from "@/features/templates/hooks/usePrintCalibration";
import { getTemplateImageUrl, getTemplateScoreImageUrl } from "../../service";
import type { PreviewSideInput } from "../../hooks/useTemplatePreview";
import { DuplicateTemplateButton } from "./DuplicateTemplateButton";
import { TemplatePreviewDialog } from "./TemplatePreviewDialog";

interface TemplateEditorProps {
  slug: string;
  templateId: string;
  /** The template list: back button and destination after saving. */
  exitHref: Route;
  labels: {
    back: string;
    duplicate: string;
    duplicating: string;
    preview: string;
    save: string;
    saving: string;
    loading: string;
    hint: string;
  };
}

/**
 * The layout editor of one template (text, photo and QR layers on the design), full screen with
 * the app's own top bar. The canvas and layer panels are the existing editor parts; the preview uses the issuing renderer.
 */
export function TemplateEditor({ slug, templateId, exitHref, labels }: TemplateEditorProps) {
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
    updateLayer,
    addTextLayer,
    deleteLayer,
    toggleLayerVisibility,
    handlePhotoUpload,
    updatePhotoLayer,
    deletePhotoLayer,
    addQRCodeLayer,
    updateQRLayer,
    deleteQRLayer,
    handleSave,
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
      <header className="fixed inset-x-0 top-0 z-50 flex h-14 items-center gap-2 border-b border-line bg-paper/90 px-3 backdrop-blur-md sm:h-16 sm:gap-3 sm:px-5">
        <Link
          href={exitHref}
          aria-label={labels.back}
          className={buttonStyles({ variant: "ghost", size: "icon" })}
        >
          <ArrowLeft aria-hidden="true" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-base font-bold text-ink sm:text-lg">{template.name}</h1>
          <p className="hidden truncate text-xs text-ink-soft sm:block">{labels.hint}</p>
        </div>
        <DuplicateTemplateButton
          slug={slug}
          templateId={templateId}
          disabled={saving}
          label={labels.duplicate}
          busyLabel={labels.duplicating}
        />
        <button
          type="button"
          onClick={() => setPreviewModalOpen(true)}
          className={buttonStyles({ variant: "secondary", size: "sm" })}
        >
          <Eye aria-hidden="true" />
          <span className="hidden sm:inline">{labels.preview}</span>
        </button>
        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={saving}
          aria-busy={saving}
          className={buttonStyles({ size: "sm" })}
        >
          {saving ? (
            <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
          ) : (
            <Save aria-hidden="true" />
          )}
          <span className="hidden sm:inline">{saving ? labels.saving : labels.save}</span>
        </button>
      </header>

      <main id="konten" className="pt-14 sm:pt-16">
        <div className="mx-auto w-full max-w-[96rem] px-3 py-4 sm:px-4 md:px-6 md:py-6">
          <div className="flex flex-col gap-3 sm:gap-4 lg:flex-row lg:items-start">
            {/* Canvas Editor */}
            <div className="lg:flex-1 lg:w-2/3 lg:self-start order-1 lg:order-1 fixed lg:static top-14 sm:top-16 left-0 right-0 lg:left-auto lg:right-auto z-20 lg:z-auto bg-surface lg:bg-transparent pb-3 lg:pb-0 shadow-md lg:shadow-none overflow-hidden lg:overflow-visible px-3 sm:px-4 md:px-6 lg:px-0 pt-2 lg:pt-0 rounded-b-2xl lg:rounded-none">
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
              updateQRLayer={updateQRLayer}
              deleteQRLayer={deleteQRLayer}
              print={{
                settings: printSettings,
                onChange: setPrintSettings,
                onCalibration: () => void calibration.download(),
                calibrating: calibration.busy,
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
      />
    </div>
  );
}
