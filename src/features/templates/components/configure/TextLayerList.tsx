"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Copy, Eye, EyeOff, Lock, Pencil, Plus, Trash2, Type } from "lucide-react";
import type { TextLayer } from "@/features/templates/hooks/useConfigurePage";
import { layerContainsToken } from "@/features/templates/system-variables";

interface TextLayerListProps {
  textLayers: TextLayer[];
  configMode: "certificate" | "score";
  selectedLayerId: string | null;
  renamingLayerId: string | null;
  renameValue: string;
  setSelectedLayerId: (id: string | null) => void;
  setSelectedPhotoLayerId: (id: string | null) => void;
  setSelectedQRLayerId: (id: string | null) => void;
  setRenamingLayerId: (id: string | null) => void;
  setRenameValue: (value: string) => void;
  addTextLayer: () => void;
  duplicateLayer?: (id: string) => void;
  deleteLayer: (id: string) => void;
  toggleLayerVisibility: (id: string) => void;
  handleLayerDoubleClick: (id: string) => void;
  handleRenameSubmit: (id: string) => void;
  t: (key: string) => string;
}

export function TextLayerList({
  textLayers,
  configMode,
  selectedLayerId,
  renamingLayerId,
  renameValue,
  setSelectedLayerId,
  setSelectedPhotoLayerId,
  setSelectedQRLayerId,
  setRenamingLayerId,
  setRenameValue,
  addTextLayer,
  duplicateLayer,
  deleteLayer,
  toggleLayerVisibility,
  handleLayerDoubleClick,
  handleRenameSubmit,
  t,
}: TextLayerListProps) {
  return (
    <div className={selectedLayerId ? "shrink-0" : "flex min-h-0 flex-1 flex-col"}>
      <div className="mb-2.5 flex shrink-0 items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-ink">
          {t("configure.textLayers")} ({textLayers.length})
        </h2>
        <Button
          variant="outline"
          size="sm"
          onClick={addTextLayer}
          className="h-8 rounded-lg px-2.5 text-xs font-semibold"
        >
          <Plus className="mr-1 size-3.5" aria-hidden="true" />
          <span>{t("configure.addLayer")}</span>
        </Button>
      </div>
      <div
        className={`space-y-1.5 overflow-y-auto pr-1 ${
          selectedLayerId ? "max-h-48 sm:max-h-56" : "min-h-0 flex-1"
        }`}
      >
        {textLayers.map((layer) => {
          const isRequired =
            configMode === "certificate"
              ? ["name", "certificate_no", "issue_date", "description"].includes(layer.id)
              : ["issue_date", "description"].includes(layer.id);
          const isSystemAuto =
            layerContainsToken(layer, "check_number") || layerContainsToken(layer, "verify_url");
          const isSelected = selectedLayerId === layer.id;

          return (
            <div
              key={layer.id}
              className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-2.5 py-2 transition-colors ${
                isSelected
                  ? "border-brand bg-brand/5"
                  : "border-line bg-paper hover:border-ink/25 hover:bg-surface/50"
              }`}
              onClick={() => {
                setSelectedLayerId(layer.id);
                setSelectedPhotoLayerId(null);
                setSelectedQRLayerId(null);
              }}
            >
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <Type
                  className={`size-3.5 shrink-0 ${isSelected ? "text-brand-strong" : "text-ink-soft"}`}
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  {renamingLayerId === layer.id ? (
                    <Input
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      onBlur={() => handleRenameSubmit(layer.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleRenameSubmit(layer.id);
                        if (e.key === "Escape") setRenamingLayerId(null);
                      }}
                      onClick={(e) => e.stopPropagation()}
                      autoFocus
                      className="h-6 text-xs"
                    />
                  ) : (
                    <div
                      className="group relative flex cursor-pointer items-center gap-1 truncate text-xs font-semibold text-ink transition-colors hover:text-brand-strong sm:text-[0.8125rem]"
                      onDoubleClick={() => handleLayerDoubleClick(layer.id)}
                      title="Double-click to rename"
                    >
                      <span className="truncate">{layer.id}</span>
                      <Pencil
                        className="size-3 shrink-0 text-ink-soft opacity-0 transition-opacity group-hover:opacity-100"
                        aria-hidden="true"
                      />
                    </div>
                  )}
                  <div className="truncate text-[0.6875rem] text-ink-soft">
                    {Math.round(layer.fontSize)}px · {layer.fontFamily}
                  </div>
                </div>
                {layer.layer === "preprinted" && (
                  <span
                    className="shrink-0 rounded-full bg-warning/10 px-1.5 py-0.5 text-[0.625rem] font-semibold text-warning"
                    title={t("app.editor.layer.preprinted")}
                  >
                    {t("app.editor.layer.preprintedBadge")}
                  </span>
                )}
                {isSystemAuto && (
                  <span
                    className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-brand/10 px-1.5 py-0.5 text-[0.625rem] font-semibold text-brand-strong"
                    title={t("configure.systemVars.readOnlyHint")}
                  >
                    <Lock className="size-2.5" aria-hidden="true" />
                    Auto
                  </span>
                )}
                {isRequired && (
                  <span className="shrink-0 rounded-full bg-verified/10 px-1.5 py-0.5 text-[0.625rem] font-semibold text-verified">
                    {t("configure.required")}
                  </span>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-0.5">
                {duplicateLayer && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      duplicateLayer(layer.id);
                    }}
                    className="size-7 shrink-0 p-0 text-ink-soft hover:text-ink"
                    title={t("configure.duplicateLayer")}
                    aria-label={t("configure.duplicateLayer")}
                  >
                    <Copy className="size-3.5" aria-hidden="true" />
                  </Button>
                )}
                {isSystemAuto && (
                  <span
                    className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-brand/10 px-1.5 py-0.5 text-[0.625rem] font-semibold text-brand-strong"
                    title={t("configure.systemVars.readOnlyHint")}
                  >
                    <Lock className="size-2.5" aria-hidden="true" />
                    Auto
                  </span>
                )}
                {isRequired && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleLayerVisibility(layer.id);
                    }}
                    className={`size-7 shrink-0 p-0 ${
                      layer.visible === false
                        ? "text-ink-soft/60 hover:text-ink-soft"
                        : "text-brand-strong hover:text-ink"
                    }`}
                    title={layer.visible === false ? "Show layer" : "Hide layer"}
                    aria-label={layer.visible === false ? "Show layer" : "Hide layer"}
                  >
                    {layer.visible === false ? (
                      <EyeOff className="size-3.5" aria-hidden="true" />
                    ) : (
                      <Eye className="size-3.5" aria-hidden="true" />
                    )}
                  </Button>
                )}
                {!isRequired && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteLayer(layer.id);
                    }}
                    className="size-7 shrink-0 p-0 text-danger hover:bg-danger/10 hover:text-danger"
                    aria-label={t("common.delete")}
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
