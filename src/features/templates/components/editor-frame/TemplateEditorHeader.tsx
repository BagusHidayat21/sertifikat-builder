"use client";

import { ArrowLeft, Check, Download, Eye, Loader2, Redo2, Save, Undo2, Upload } from "lucide-react";
import { useRef } from "react";
import { buttonStyles } from "@/components/site/button-styles";
import { DuplicateTemplateButton } from "./DuplicateTemplateButton";

export interface TemplateEditorLabels {
  back: string;
  duplicate: string;
  duplicating: string;
  exportJson: string;
  importJson: string;
  preview: string;
  save: string;
  saving: string;
  loading: string;
  hint: string;
  undo: string;
  redo: string;
  unsaved: string;
  saved: string;
  leaveTitle: string;
  leaveBody: string;
  leaveConfirm: string;
}

interface TemplateEditorHeaderProps {
  slug: string;
  templateId: string;
  templateName: string;
  saving: boolean;
  isDirty: boolean;
  justSaved: boolean;
  canUndo: boolean;
  canRedo: boolean;
  labels: TemplateEditorLabels;
  onBack: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onExportLayout: () => void;
  onImportLayout: (rawJson: string) => void;
  onPreview: () => void;
  onSave: () => void;
}

/** Fixed top bar for the full-screen template editor. */
export function TemplateEditorHeader({
  slug,
  templateId,
  templateName,
  saving,
  isDirty,
  justSaved,
  canUndo,
  canRedo,
  labels,
  onBack,
  onUndo,
  onRedo,
  onExportLayout,
  onImportLayout,
  onPreview,
  onSave,
}: TemplateEditorHeaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <header className="fixed inset-x-0 top-0 z-50 flex h-14 items-center gap-2 border-b border-line bg-paper/90 px-3 backdrop-blur-md sm:h-16 sm:gap-3 sm:px-5">
      <button
        type="button"
        onClick={onBack}
        aria-label={labels.back}
        className={buttonStyles({ variant: "ghost", size: "icon" })}
      >
        <ArrowLeft aria-hidden="true" />
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h1 className="truncate text-base font-bold text-ink sm:text-lg">{templateName}</h1>
          {isDirty ? (
            <span className="hidden shrink-0 rounded-full bg-warning/10 px-2 py-0.5 text-xs font-semibold text-warning sm:inline-flex">
              {labels.unsaved}
            </span>
          ) : justSaved ? (
            <span className="hidden shrink-0 items-center gap-1 rounded-full bg-verified/10 px-2 py-0.5 text-xs font-semibold text-verified sm:inline-flex">
              <Check className="size-3" aria-hidden="true" />
              {labels.saved}
            </span>
          ) : null}
        </div>
        <p className="hidden truncate text-xs text-ink-soft sm:block">{labels.hint}</p>
      </div>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo || saving}
          aria-label={labels.undo}
          title={labels.undo}
          className={buttonStyles({ variant: "ghost", size: "icon" })}
        >
          <Undo2 aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo || saving}
          aria-label={labels.redo}
          title={labels.redo}
          className={buttonStyles({ variant: "ghost", size: "icon" })}
        >
          <Redo2 aria-hidden="true" />
        </button>
      </div>
      <DuplicateTemplateButton
        slug={slug}
        templateId={templateId}
        disabled={saving}
        label={labels.duplicate}
        busyLabel={labels.duplicating}
      />
      <div className="hidden items-center gap-1 sm:flex">
        <button
          type="button"
          onClick={onExportLayout}
          disabled={saving}
          aria-label={labels.exportJson}
          title={labels.exportJson}
          className={buttonStyles({ variant: "ghost", size: "icon" })}
        >
          <Download aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={saving}
          aria-label={labels.importJson}
          title={labels.importJson}
          className={buttonStyles({ variant: "ghost", size: "icon" })}
        >
          <Upload aria-hidden="true" />
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            void file.text().then(onImportLayout);
          }}
        />
      </div>
      <button
        type="button"
        onClick={onPreview}
        className={buttonStyles({ variant: "secondary", size: "sm" })}
      >
        <Eye aria-hidden="true" />
        <span className="hidden sm:inline">{labels.preview}</span>
      </button>
      <button
        type="button"
        onClick={onSave}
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
  );
}
