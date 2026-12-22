"use client";

import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  Eye,
  Loader2,
  MoreHorizontal,
  Redo2,
  Save,
  Undo2,
  Upload,
} from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/app/Menu";
import { orgHref } from "@/components/app/nav";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { duplicateTemplate } from "../../actions";

export interface TemplateEditorLabels {
  back: string;
  duplicate: string;
  duplicating: string;
  exportJson: string;
  importJson: string;
  moreActions: string;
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

/** Fixed top bar for the full-screen template editor, responsive across 360px–1280px+ screens. */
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
  const { t } = useLanguage();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [duplicating, setDuplicating] = useState(false);

  async function handleDuplicate() {
    if (duplicating || saving) return;
    setDuplicating(true);
    try {
      const result = await duplicateTemplate(slug, templateId);
      if (result.ok && result.id) {
        toast.success(t("app.templates.duplicated"));
        router.push(orgHref(slug, `template/${result.id}`));
        return;
      }
      toast.error(t("app.templates.duplicateFailed"));
    } catch {
      toast.error(t("app.templates.duplicateFailed"));
    } finally {
      setDuplicating(false);
    }
  }

  return (
    <header className="fixed inset-x-0 top-0 z-50 flex h-14 items-center gap-1.5 border-b border-line bg-paper/90 px-2.5 backdrop-blur-md sm:h-16 sm:gap-3 sm:px-5">
      <button
        type="button"
        onClick={onBack}
        aria-label={labels.back}
        className={buttonStyles({ variant: "ghost", size: "icon", className: "shrink-0" })}
      >
        <ArrowLeft aria-hidden="true" />
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h1 className="truncate text-sm font-bold text-ink sm:text-lg">{templateName}</h1>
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
        <p className="hidden truncate text-xs text-ink-soft lg:block">{labels.hint}</p>
      </div>

      <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
        <div className="hidden items-center gap-1 md:flex">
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

        <Menu>
          <MenuTrigger asChild>
            <button
              type="button"
              disabled={saving}
              aria-label={labels.moreActions}
              title={labels.moreActions}
              className={buttonStyles({ variant: "ghost", size: "icon" })}
            >
              <MoreHorizontal aria-hidden="true" />
            </button>
          </MenuTrigger>
          <MenuContent align="end">
            <MenuItem disabled={!canUndo || saving} onSelect={onUndo} className="md:hidden">
              <Undo2 aria-hidden="true" />
              {labels.undo}
            </MenuItem>
            <MenuItem disabled={!canRedo || saving} onSelect={onRedo} className="md:hidden">
              <Redo2 aria-hidden="true" />
              {labels.redo}
            </MenuItem>
            <MenuSeparator className="md:hidden" />
            <MenuItem disabled={duplicating || saving} onSelect={() => void handleDuplicate()}>
              {duplicating ? (
                <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
              ) : (
                <Copy aria-hidden="true" />
              )}
              {duplicating ? labels.duplicating : labels.duplicate}
            </MenuItem>
            <MenuSeparator />
            <MenuItem disabled={saving} onSelect={onExportLayout}>
              <Download aria-hidden="true" />
              {labels.exportJson}
            </MenuItem>
            <MenuItem disabled={saving} onSelect={() => fileInputRef.current?.click()}>
              <Upload aria-hidden="true" />
              {labels.importJson}
            </MenuItem>
          </MenuContent>
        </Menu>

        <button
          type="button"
          onClick={onPreview}
          aria-label={labels.preview}
          className={buttonStyles({
            variant: "secondary",
            size: "sm",
            className: "whitespace-nowrap",
          })}
        >
          <Eye aria-hidden="true" />
          <span className="hidden sm:inline">{labels.preview}</span>
        </button>

        <button
          type="button"
          onClick={onSave}
          disabled={saving}
          aria-busy={saving}
          aria-label={saving ? labels.saving : labels.save}
          className={buttonStyles({ size: "sm", className: "whitespace-nowrap" })}
        >
          {saving ? (
            <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
          ) : (
            <Save aria-hidden="true" />
          )}
          <span className="hidden sm:inline">{saving ? labels.saving : labels.save}</span>
        </button>
      </div>
    </header>
  );
}
