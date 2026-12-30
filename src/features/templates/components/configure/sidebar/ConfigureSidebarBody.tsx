"use client";

import { PhotoLayerSection } from "@/features/templates/components/configure/PhotoLayerSection";
import { QRLayerSection } from "@/features/templates/components/configure/QRLayerSection";
import { TextLayerList } from "@/features/templates/components/configure/TextLayerList";
import { TextLayerProperties } from "@/features/templates/components/configure/TextLayerProperties";
import { extractDynamicPlaceholders, printLayerOf } from "@/lib/render/print-mode";
import type { ConfigureSidebarProps } from "../ConfigureSidebar";
import { NumberingSettingsSection } from "../NumberingSettingsSection";
import { PrintLayerSelect } from "../PrintLayerSelect";
import { PrintSettingsSection } from "../PrintSettingsSection";
import type { InspectorTab } from "./ConfigureSidebarHeader";

interface ConfigureSidebarBodyProps {
  activeTab: InspectorTab;
  sidebar: ConfigureSidebarProps;
}

export function ConfigureSidebarBody({ activeTab, sidebar }: ConfigureSidebarBodyProps) {
  const {
    template,
    templateImageDimensions,
    configMode,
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
    ensureCheckNumberBelowQR,
    hasCheckNumberLayer,
    updateQRLayer,
    deleteQRLayer,
    centerLayer,
    print,
    numbering,
    t,
  } = sidebar;

  const selectedPhoto = photoLayers.find((l) => l.id === selectedPhotoLayerId);
  const selectedQR = qrLayers.find((l) => l.id === selectedQRLayerId);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-3 py-3.5 sm:px-4 sm:py-4">
      {activeTab === "text" && (
        <>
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
        </>
      )}

      {activeTab === "photo" && (
        <>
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
        </>
      )}

      {activeTab === "qr" && (
        <>
          <QRLayerSection
            qrLayers={qrLayers}
            selectedQRLayerId={selectedQRLayerId}
            templateImageDimensions={templateImageDimensions}
            setSelectedQRLayerId={setSelectedQRLayerId}
            setSelectedLayerId={setSelectedLayerId}
            setSelectedPhotoLayerId={setSelectedPhotoLayerId}
            addQRCodeLayer={addQRCodeLayer}
            ensureCheckNumberBelowQR={ensureCheckNumberBelowQR}
            hasCheckNumberLayer={hasCheckNumberLayer}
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
        </>
      )}

      {activeTab === "settings" && (
        <div className="space-y-5 [&>*:first-child]:border-t-0 [&>*:first-child]:pt-0">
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
      )}
    </div>
  );
}
