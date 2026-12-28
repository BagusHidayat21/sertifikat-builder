"use client";

import type { TextLayer } from "@/features/templates/hooks/useConfigurePage";
import { isRequiredPlainLayer, type RichTextSelection } from "./text-properties/rich-text-style";
import { TextLayerDefaultText } from "./text-properties/TextLayerDefaultText";
import { TextLayerPositionSection } from "./text-properties/TextLayerPositionSection";
import { TextLayerTypographySection } from "./text-properties/TextLayerTypographySection";

interface TextLayerPropertiesProps {
  selectedLayer: TextLayer;
  templateImageDimensions: { width: number; height: number } | null;
  richTextSelection: RichTextSelection;
  setRichTextSelection: (sel: RichTextSelection) => void;
  updateLayer: (id: string, updates: Partial<TextLayer>) => void;
  onCenter?: (axis: "x" | "y") => void;
  setPreviewTexts: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  t: (key: string) => string;
}

const LABEL_CLASS = "mb-1 block text-xs font-medium text-ink-soft";
const INPUT_CLASS = "h-9 w-full rounded-lg text-xs";
const SELECT_CLASS = "h-9 w-full rounded-lg border-line bg-paper text-xs text-ink";

export function TextLayerProperties({
  selectedLayer,
  templateImageDimensions,
  richTextSelection,
  setRichTextSelection,
  updateLayer,
  onCenter,
  setPreviewTexts,
  t,
}: TextLayerPropertiesProps) {
  return (
    <div className="shrink-0 space-y-3 border-t border-line pt-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="truncate text-xs font-semibold uppercase tracking-wide text-ink">
          {selectedLayer.id}
        </h3>
      </div>

      {!isRequiredPlainLayer(selectedLayer.id) && (
        <TextLayerDefaultText
          selectedLayer={selectedLayer}
          setRichTextSelection={setRichTextSelection}
          updateLayer={updateLayer}
          setPreviewTexts={setPreviewTexts}
          t={t}
        />
      )}

      <TextLayerPositionSection
        selectedLayer={selectedLayer}
        templateImageDimensions={templateImageDimensions}
        updateLayer={updateLayer}
        onCenter={onCenter}
        labelClass={LABEL_CLASS}
        inputClass={INPUT_CLASS}
        t={t}
      />

      <TextLayerTypographySection
        selectedLayer={selectedLayer}
        richTextSelection={richTextSelection}
        updateLayer={updateLayer}
        setPreviewTexts={setPreviewTexts}
        labelClass={LABEL_CLASS}
        inputClass={INPUT_CLASS}
        selectClass={SELECT_CLASS}
        t={t}
      />
    </div>
  );
}
