"use client";

import { ImageIcon, QrCode, SlidersHorizontal, Type } from "lucide-react";
import { useState } from "react";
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
import { cn } from "@/lib/utils";
import { NumberingSettingsSection } from "./NumberingSettingsSection";
import { PrintLayerSelect } from "./PrintLayerSelect";
import { PrintSettingsSection } from "./PrintSettingsSection";

type InspectorTab = "text" | "photo" | "qr" | "settings";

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
  const [tab, setTab] = useState<InspectorTab>("text");
  const [prevSelection, setPrevSelection] = useState({
    text: selectedLayerId,
    photo: selectedPhotoLayerId,
    qr: selectedQRLayerId,
  });

  // Switch inspector tab automatically when user selects a different layer type on the canvas.
  let activeTab = tab;
  if (
    prevSelection.text !== selectedLayerId ||
    prevSelection.photo !== selectedPhotoLayerId ||
    prevSelection.qr !== selectedQRLayerId
  ) {
    setPrevSelection({
      text: selectedLayerId,
      photo: selectedPhotoLayerId,
      qr: selectedQRLayerId,
    });
    if (selectedPhotoLayerId && selectedPhotoLayerId !== prevSelection.photo) {
      activeTab = "photo";
      setTab("photo");
    } else if (selectedQRLayerId && selectedQRLayerId !== prevSelection.qr) {
      activeTab = "qr";
      setTab("qr");
    } else if (selectedLayerId && selectedLayerId !== prevSelection.text) {
      activeTab = "text";
      setTab("text");
    }
  }

  const selectedPhoto = photoLayers.find((l) => l.id === selectedPhotoLayerId);
  const selectedQR = qrLayers.find((l) => l.id === selectedQRLayerId);
  const hasSettingsTab = Boolean(numbering || print);

  const tabs: Array<{
    key: InspectorTab;
    label: string;
    icon: typeof Type;
    count?: number;
  }> = [
    { key: "text", label: t("app.editor.tab.text"), icon: Type, count: textLayers.length },
    { key: "photo", label: t("app.editor.tab.photo"), icon: ImageIcon, count: photoLayers.length },
    { key: "qr", label: t("app.editor.tab.qr"), icon: QrCode, count: qrLayers.length },
    ...(hasSettingsTab
      ? [{ key: "settings" as const, label: t("app.editor.tab.settings"), icon: SlidersHorizontal }]
      : []),
  ];

  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-10 order-2 px-3 sm:px-4 md:px-6 lg:relative lg:bottom-auto lg:left-auto lg:right-auto lg:top-auto lg:z-auto lg:order-2 lg:w-[23rem] lg:flex-shrink-0 lg:self-stretch lg:px-0 xl:w-[25rem]"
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
        className="flex h-auto flex-col overflow-hidden rounded-2xl border border-line bg-paper shadow-sm lg:absolute lg:inset-0 lg:h-full lg:max-h-none"
        style={{
          maxHeight: isDesktop ? "none" : "100%",
        }}
      >
        {/* Sticky top controls: Front/Back switch + Inspector tabs */}
        <div className="shrink-0 space-y-2.5 border-b border-line bg-paper px-3 py-3 sm:px-4">
          {template.is_dual_template && (
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-surface p-1">
              <button
                type="button"
                aria-pressed={configMode === "certificate"}
                onClick={() => setConfigMode("certificate")}
                className={cn(
                  "h-8 rounded-lg px-3 text-xs font-semibold transition-colors",
                  configMode === "certificate"
                    ? "bg-brand-strong text-on-brand shadow-sm"
                    : "text-ink-soft hover:text-ink",
                )}
              >
                {t("configure.front")}
              </button>
              <button
                type="button"
                aria-pressed={configMode === "score"}
                onClick={() => setConfigMode("score")}
                className={cn(
                  "h-8 rounded-lg px-3 text-xs font-semibold transition-colors",
                  configMode === "score"
                    ? "bg-brand-strong text-on-brand shadow-sm"
                    : "text-ink-soft hover:text-ink",
                )}
              >
                {t("configure.back")}
              </button>
            </div>
          )}

          <div
            role="tablist"
            aria-label={t("app.editor.tab.label")}
            className={cn(
              "grid gap-1 rounded-xl bg-surface p-1",
              tabs.length === 4 ? "grid-cols-4" : "grid-cols-3",
            )}
          >
            {tabs.map(({ key, label, icon: Icon, count }) => {
              const active = activeTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(key)}
                  className={cn(
                    "flex h-9 min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-[0.6875rem] font-semibold transition-colors",
                    active
                      ? "bg-paper text-ink shadow-sm"
                      : "text-ink-soft hover:bg-paper/60 hover:text-ink",
                  )}
                >
                  <span className="flex items-center gap-1">
                    <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                    {typeof count === "number" && (
                      <span className={cn("tabular-nums", active ? "text-brand-strong" : "")}>
                        {count}
                      </span>
                    )}
                  </span>
                  <span className="max-w-full truncate leading-none">{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable inspector body */}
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
      </div>
    </div>
  );
}
