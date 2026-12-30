"use client";

import { useState } from "react";
import type { Template } from "@/features/templates";
import type { TextLayer } from "@/features/templates/hooks/useConfigurePage";
import type {
  NumberingConfig,
  PhotoLayerConfig,
  PrintSettings,
  QRCodeLayerConfig,
} from "@/types/template-layout";
import { ConfigureSidebarBody } from "./sidebar/ConfigureSidebarBody";
import { ConfigureSidebarHeader, type InspectorTab } from "./sidebar/ConfigureSidebarHeader";

export interface ConfigureSidebarProps {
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
  ensureCheckNumberBelowQR?: (qrId: string) => void;
  hasCheckNumberLayer?: boolean;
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

export function ConfigureSidebar(props: ConfigureSidebarProps) {
  const {
    template,
    templateImageDimensions,
    configMode,
    setConfigMode,
    isDesktop,
    textLayers,
    selectedLayerId,
    photoLayers,
    selectedPhotoLayerId,
    qrLayers,
    selectedQRLayerId,
    print,
    numbering,
    t,
  } = props;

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
        <ConfigureSidebarHeader
          isDualTemplate={Boolean(template.is_dual_template)}
          configMode={configMode}
          setConfigMode={setConfigMode}
          activeTab={activeTab}
          onSelectTab={setTab}
          textCount={textLayers.length}
          photoCount={photoLayers.length}
          qrCount={qrLayers.length}
          hasSettingsTab={Boolean(numbering || print)}
          t={t}
        />

        <ConfigureSidebarBody activeTab={activeTab} sidebar={props} />
      </div>
    </div>
  );
}
