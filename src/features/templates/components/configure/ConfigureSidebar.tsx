import { Button } from "@/components/ui/button";
import { TextLayerList } from "@/features/templates/components/configure/TextLayerList";
import { PhotoLayerSection } from "@/features/templates/components/configure/PhotoLayerSection";
import { QRLayerSection } from "@/features/templates/components/configure/QRLayerSection";
import { TextLayerProperties } from "@/features/templates/components/configure/TextLayerProperties";
import type { Template } from "@/features/templates";
import type { TextLayer } from "@/features/templates/hooks/useConfigurePage";
import type {
  NumberingConfig,
  PhotoLayerConfig,
  PrintSettings,
  QRCodeLayerConfig,
} from "@/types/template-layout";
import { extractDynamicPlaceholders, printLayerOf } from "@/lib/render/print-mode";
import { NumberingSettingsSection } from "./NumberingSettingsSection";
import { PrintLayerSelect } from "./PrintLayerSelect";
import { PrintSettingsSection } from "./PrintSettingsSection";

interface ConfigureSidebarProps {
  template: Template;
  templateImageDimensions: { width: number; height: number } | null;
  configMode: "certificate" | "score";
  setConfigMode: (mode: "certificate" | "score") => void;
  isDesktop: boolean;

  textLayers: TextLayer[];
  selectedLayerId: string | null;
  renamingLayerId: string | null;
  renameValue: string;
  selectedLayer: TextLayer | undefined;
  setSelectedLayerId: (id: string | null) => void;
  setRenamingLayerId: (id: string | null) => void;
  setRenameValue: (val: string) => void;
  addTextLayer: () => void;
  duplicateLayer?: (id: string) => void;
  deleteLayer: (id: string) => void;
  toggleLayerVisibility: (id: string) => void;
  handleLayerDoubleClick: (id: string) => void;
  handleRenameSubmit: (oldId: string) => void;
  richTextSelection: { start: number; end: number };
  setRichTextSelection: (sel: { start: number; end: number }) => void;
  updateLayer: (id: string, updates: Partial<TextLayer>) => void;
  setPreviewTexts: React.Dispatch<React.SetStateAction<Record<string, string>>>;

  photoLayers: PhotoLayerConfig[];
  selectedPhotoLayerId: string | null;
  setSelectedPhotoLayerId: (id: string | null) => void;
  uploadingPhoto: boolean;
  handlePhotoUpload: (event: React.ChangeEvent<HTMLInputElement>) => Promise<void>;
  updatePhotoLayer: (id: string, updates: Partial<PhotoLayerConfig>) => void;
  deletePhotoLayer: (id: string) => void;

  qrLayers: QRCodeLayerConfig[];
  selectedQRLayerId: string | null;
  setSelectedQRLayerId: (id: string | null) => void;
  addQRCodeLayer: () => void;
  updateQRLayer: (id: string, updates: Partial<QRCodeLayerConfig>) => void;
  deleteQRLayer: (id: string) => void;
  centerLayer?: (kind: "text" | "photo" | "qr", id: string, axis: "x" | "y") => void;

  /** Printing on pre-printed paper (whole template); the new editor only. */
  print?: {
    settings: PrintSettings;
    onChange: (settings: PrintSettings) => void;
    onCalibration: () => void;
    calibrating: boolean;
  };
  /** Certificate numbering mode (organization default vs custom pattern). */
  numbering?: {
    value: NumberingConfig | null;
    tenantCode?: string;
    onChange: (value: NumberingConfig | null) => void;
  };

  t: (key: string) => string;
}

export function ConfigureSidebar({
  template,
  templateImageDimensions,
  configMode,
  setConfigMode,
  isDesktop,

  textLayers,
  selectedLayerId,
  renamingLayerId,
  renameValue,
  selectedLayer,
  setSelectedLayerId,
  setRenamingLayerId,
  setRenameValue,
  addTextLayer,
  duplicateLayer,
  deleteLayer,
  toggleLayerVisibility,
  handleLayerDoubleClick,
  handleRenameSubmit,
  richTextSelection,
  setRichTextSelection,
  updateLayer,
  setPreviewTexts,

  photoLayers,
  selectedPhotoLayerId,
  setSelectedPhotoLayerId,
  uploadingPhoto,
  handlePhotoUpload,
  updatePhotoLayer,
  deletePhotoLayer,

  qrLayers,
  selectedQRLayerId,
  setSelectedQRLayerId,
  addQRCodeLayer,
  updateQRLayer,
  deleteQRLayer,
  centerLayer,
  print,
  numbering,

  t,
}: ConfigureSidebarProps) {
  const selectedPhoto = photoLayers.find((l) => l.id === selectedPhotoLayerId);
  const selectedQR = qrLayers.find((l) => l.id === selectedQRLayerId);
  return (
    <div
      className="lg:w-1/3 lg:flex-shrink-0 order-2 lg:order-2 fixed lg:static lg:top-auto left-0 right-0 lg:left-auto lg:right-auto bottom-0 lg:bottom-auto z-10 lg:z-auto px-3 sm:px-4 md:px-6 lg:px-0"
      style={{
        top: isDesktop
          ? "auto"
          : templateImageDimensions &&
              templateImageDimensions.height > templateImageDimensions.width
            ? "calc(55dvh + 6.5rem)"
            : "calc(38dvh + 5.5rem)",
      }}
    >
      <div
        className="bg-white dark:bg-gray-900 rounded-lg shadow-lg border border-gray-200 dark:border-gray-800 pt-3 sm:pt-4 md:pt-6 px-3 sm:px-4 md:px-6 pb-3 space-y-4 sm:space-y-6 lg:sticky lg:top-24 lg:h-auto lg:p-6 lg:space-y-6 h-auto lg:max-h-[calc(100dvh-8rem)] overflow-y-auto"
        style={{
          maxHeight: isDesktop ? "calc(100dvh - 8rem)" : "100%",
        }}
      >
        {/* Mode Switcher - Only for dual templates */}
        {template.is_dual_template && (
          <div className="flex items-center gap-1 bg-gray-100 dark:bg-gray-800 rounded-lg p-1 mb-4">
            <Button
              variant={configMode === "certificate" ? "default" : "ghost"}
              size="sm"
              onClick={() => setConfigMode("certificate")}
              className={`flex-1 h-8 px-3 text-sm ${configMode === "certificate" ? "bg-blue-600 text-white hover:bg-blue-700" : "hover:bg-gray-200 dark:hover:bg-gray-700"}`}
            >
              {t("configure.front")}
            </Button>
            <Button
              variant={configMode === "score" ? "default" : "ghost"}
              size="sm"
              onClick={() => setConfigMode("score")}
              className={`flex-1 h-8 px-3 text-sm ${configMode === "score" ? "bg-blue-600 text-white hover:bg-blue-700" : "hover:bg-gray-200 dark:hover:bg-gray-700"}`}
            >
              {t("configure.back")}
            </Button>
          </div>
        )}

        {/* Text Layers List */}
        <TextLayerList
          textLayers={textLayers}
          configMode={configMode}
          selectedLayerId={selectedLayerId}
          renamingLayerId={renamingLayerId}
          renameValue={renameValue}
          setSelectedLayerId={setSelectedLayerId}
          setSelectedPhotoLayerId={setSelectedPhotoLayerId}
          setSelectedQRLayerId={setSelectedQRLayerId}
          setRenamingLayerId={setRenamingLayerId}
          setRenameValue={setRenameValue}
          addTextLayer={addTextLayer}
          duplicateLayer={duplicateLayer}
          deleteLayer={deleteLayer}
          toggleLayerVisibility={toggleLayerVisibility}
          handleLayerDoubleClick={handleLayerDoubleClick}
          handleRenameSubmit={handleRenameSubmit}
          t={t}
        />

        {/* Text Layer Properties */}
        {selectedLayer && (
          <TextLayerProperties
            selectedLayer={selectedLayer}
            templateImageDimensions={templateImageDimensions}
            richTextSelection={richTextSelection}
            setRichTextSelection={setRichTextSelection}
            updateLayer={updateLayer}
            onCenter={
              centerLayer ? (axis) => centerLayer("text", selectedLayer.id, axis) : undefined
            }
            setPreviewTexts={setPreviewTexts}
            t={t}
          />
        )}
        {selectedLayer && (
          <PrintLayerSelect
            value={printLayerOf(selectedLayer, "text")}
            dynamicVariables={extractDynamicPlaceholders(selectedLayer)}
            onChange={(layer) => updateLayer(selectedLayer.id, { layer })}
            t={t}
          />
        )}

        {/* Photo Layers */}
        <PhotoLayerSection
          photoLayers={photoLayers}
          selectedPhotoLayerId={selectedPhotoLayerId}
          uploadingPhoto={uploadingPhoto}
          templateImageDimensions={templateImageDimensions}
          setSelectedPhotoLayerId={setSelectedPhotoLayerId}
          setSelectedLayerId={setSelectedLayerId}
          setSelectedQRLayerId={setSelectedQRLayerId}
          handlePhotoUpload={handlePhotoUpload}
          updatePhotoLayer={updatePhotoLayer}
          onCenter={centerLayer ? (id, axis) => centerLayer("photo", id, axis) : undefined}
          deletePhotoLayer={deletePhotoLayer}
          t={t}
        />
        {selectedPhoto && (
          <PrintLayerSelect
            value={printLayerOf(selectedPhoto, "photo")}
            onChange={(layer) => updatePhotoLayer(selectedPhoto.id, { layer })}
            t={t}
          />
        )}

        {/* QR Code Layers */}
        <QRLayerSection
          qrLayers={qrLayers}
          selectedQRLayerId={selectedQRLayerId}
          templateImageDimensions={templateImageDimensions}
          setSelectedQRLayerId={setSelectedQRLayerId}
          setSelectedLayerId={setSelectedLayerId}
          setSelectedPhotoLayerId={setSelectedPhotoLayerId}
          addQRCodeLayer={addQRCodeLayer}
          updateQRLayer={updateQRLayer}
          onCenter={centerLayer ? (id, axis) => centerLayer("qr", id, axis) : undefined}
          deleteQRLayer={deleteQRLayer}
          t={t}
        />
        {selectedQR && (
          <PrintLayerSelect
            value={printLayerOf(selectedQR, "qr")}
            onChange={(layer) => updateQRLayer(selectedQR.id, { layer })}
            t={t}
          />
        )}

        {numbering && (
          <NumberingSettingsSection
            value={numbering.value}
            templateId={template.id}
            tenantId={template.tenant_id}
            tenantCode={numbering.tenantCode}
            onChange={numbering.onChange}
            t={t}
          />
        )}

        {print && <PrintSettingsSection {...print} t={t} />}
      </div>
    </div>
  );
}
