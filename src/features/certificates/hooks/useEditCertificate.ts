"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { confirmToast } from "@/components/shared/ConfirmToast";
import { getTemplate, type Template } from "@/features/templates";
import type { TemplateLayoutConfig } from "@/types/template-layout";
import {
  certificateToDraft,
  extractCustomFieldsAndValues,
  RENDERED_FIELDS,
  toRerenderEdits,
  validateEditDraft,
  type CustomEditField,
  type EditDraft,
  type EditErrors,
  type EditField,
} from "../edit-draft";
import { certificateImageSrc } from "../image-src";
import { getRenderData, saveRenderData } from "../render-data";
import {
  layoutChangedSince,
  rerenderBlocker,
  rerenderCertificate,
  type RerenderBlocker,
} from "../rerender";
import type { Certificate, CertificateRenderData, UpdateCertificateData } from "../types";
import { EMPTY_PREVIEW, useEditCertificatePreview } from "./useEditCertificatePreview";

export type { CustomEditField, EditDraft, EditErrors, EditField };

/** Everything the dialog needs to know about re-rendering this certificate. */
interface LoadedContext {
  certificateId: string;
  template: Template | null;
  layout: TemplateLayoutConfig | null;
  renderData: CertificateRenderData | null;
  blocker: RerenderBlocker | null;
  layoutChanged: boolean;
  customFields: CustomEditField[];
  initialCustomValues: Record<string, string>;
}

interface UseEditCertificateOptions {
  update: (id: string, data: UpdateCertificateData) => Promise<Certificate>;
  t: (key: string) => string;
}

export function useEditCertificate({ update, t }: UseEditCertificateOptions) {
  const [editing, setEditing] = useState<Certificate | null>(null);
  const [draft, setDraft] = useState<EditDraft | null>(null);
  const [customDraft, setCustomDraft] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState<Partial<Record<EditField, boolean>>>({});
  const [loaded, setLoaded] = useState<LoadedContext | null>(null);
  const [saving, setSaving] = useState(false);

  // Template, layout and render data decide whether the image can be rendered again.
  const editingId = editing?.id ?? null;
  const editingTemplateId = editing?.template_id ?? null;
  useEffect(() => {
    if (!editingId) return;
    let cancelled = false;
    (async () => {
      const [renderData, template] = await Promise.all([
        getRenderData(editingId),
        editingTemplateId ? getTemplate(editingTemplateId).catch(() => null) : null,
      ]);
      const layout = template?.layout_config ?? null;
      if (cancelled) return;
      const { fields: customFields, values: initialCustomValues } = extractCustomFieldsAndValues(
        template,
        layout,
        renderData,
      );
      setCustomDraft(initialCustomValues);
      setLoaded({
        certificateId: editingId,
        template,
        layout,
        renderData,
        blocker: rerenderBlocker({ renderData, template, layout }),
        layoutChanged: !!renderData && !!layout && layoutChangedSince(renderData, layout),
        customFields,
        initialCustomValues,
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [editingId, editingTemplateId]);

  // null while loading, so the dialog can say it is still checking.
  const context = editing && loaded?.certificateId === editing.id ? loaded : null;
  const canRerender = !!context && !context.blocker;

  const errors = useMemo(() => (draft ? validateEditDraft(draft) : {}), [draft]);
  const hasErrors = Object.keys(errors).length > 0;

  const original = useMemo(() => (editing ? certificateToDraft(editing) : null), [editing]);
  const changedFields = useMemo(
    () =>
      draft && original
        ? (Object.keys(draft) as EditField[]).filter((f) => draft[f] !== original[f])
        : [],
    [draft, original],
  );
  const customChanged = useMemo(() => {
    if (!context) return false;
    return context.customFields.some(
      ({ id }) => (customDraft[id] ?? "") !== (context.initialCustomValues[id] ?? ""),
    );
  }, [context, customDraft]);
  const hasChanges = changedFields.length > 0 || customChanged;
  const renderChanged = changedFields.some((f) => RENDERED_FIELDS.includes(f)) || customChanged;
  const willRerender = canRerender && renderChanged;

  const { preview, resetPreview } = useEditCertificatePreview({
    editing,
    template: context?.template ?? null,
    layout: context?.layout ?? null,
    renderData: context?.renderData ?? null,
    canRerender,
    renderChanged,
    hasErrors,
    draft,
    customDraft,
    customChanged,
  });

  const openEdit = useCallback(
    (certificate: Certificate) => {
      setEditing(certificate);
      setDraft(certificateToDraft(certificate));
      setCustomDraft({});
      setTouched({});
      resetPreview();
    },
    [resetPreview],
  );

  const close = useCallback(() => {
    setEditing(null);
    setDraft(null);
    setCustomDraft({});
    resetPreview();
  }, [resetPreview]);

  const setField = useCallback((field: EditField, value: string) => {
    setDraft((d) => (d ? { ...d, [field]: value } : d));
    setTouched((s) => ({ ...s, [field]: true }));
  }, []);

  const setCustomField = useCallback((id: string, value: string) => {
    setCustomDraft((prev) => ({ ...prev, [id]: value }));
  }, []);

  // Back to the stored images when the edits no longer change anything that is drawn.
  const showLivePreview = willRerender && !hasErrors;
  const storedFront = certificateImageSrc(editing, "certificate");
  const storedBack = certificateImageSrc(editing, "score");

  const submit = useCallback(async () => {
    if (!editing || !draft || saving) return;
    if (hasErrors) {
      setTouched({
        certificate_no: true,
        name: true,
        description: true,
        issue_date: true,
        expired_date: true,
        category: true,
      });
      return;
    }
    const data: UpdateCertificateData = {
      certificate_no: draft.certificate_no.trim(),
      name: draft.name.trim(),
      description: draft.description,
      issue_date: draft.issue_date,
      expired_date: draft.expired_date || undefined,
      category: draft.category || undefined,
    };

    setSaving(true);
    try {
      if (willRerender && context?.template && context.layout && context.renderData) {
        const { renderData: nextRenderData, ...files } = await rerenderCertificate({
          certificate: editing,
          template: context.template,
          layout: context.layout,
          renderData: context.renderData,
          edits: toRerenderEdits(draft, customDraft, customChanged),
        });
        try {
          await update(editing.id, { ...data, ...files });
        } catch (err) {
          console.error("[edit-certificate] Row update failed after re-render:", err);
          toast.error(t("certificates.edit.savePartial"), { duration: 8000 });
          return;
        }
        await saveRenderData(editing.id, editing.tenant_id, nextRenderData);
        toast.success(t("certificates.edit.savedRerendered"), { duration: 3000 });
      } else {
        await update(editing.id, data);
        toast.success(t("certificates.updateSuccess"), { duration: 2000 });
      }
      close();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("certificates.updateFailed"), {
        duration: 5000,
      });
    } finally {
      setSaving(false);
    }
  }, [
    editing,
    draft,
    customDraft,
    customChanged,
    saving,
    hasErrors,
    willRerender,
    context,
    update,
    close,
    t,
  ]);

  const requestClose = useCallback(async () => {
    if (saving) return;
    if (hasChanges) {
      const discard = await confirmToast(t("certificates.edit.discardChanges"), {
        confirmText: t("certificates.edit.discard"),
        cancelText: t("certificates.edit.keepEditing"),
        tone: "destructive",
      });
      if (!discard) return;
    }
    close();
  }, [saving, hasChanges, close, t]);

  return {
    editing,
    draft,
    customFields: context?.customFields ?? [],
    customDraft,
    setCustomField,
    isOpen: !!editing,
    openEdit,
    requestClose,
    setField,
    errors,
    touched,
    hasChanges,
    saving,
    submit,
    context,
    willRerender,
    backExpected: !!context?.template?.score_image_url,
    frontSrc: (showLivePreview && preview.front) || storedFront,
    backSrc: (showLivePreview && preview.back) || storedBack,
    preview: showLivePreview ? preview : EMPTY_PREVIEW,
  };
}

export type EditCertificateState = ReturnType<typeof useEditCertificate>;
