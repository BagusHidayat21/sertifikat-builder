"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { confirmToast } from "@/components/shared/ConfirmToast";
import { getTemplate, type Template } from "@/features/templates";
import type { TemplateLayoutConfig } from "@/types/template-layout";
import { certificateImageSrc } from "../image-src";
import { fieldLabel, issueFields } from "../issue-plan";
import { getRenderData, saveRenderData } from "../render-data";
import {
  buildRerenderPlan,
  layoutChangedSince,
  renderRerenderPreview,
  rerenderBlocker,
  rerenderCertificate,
  type RerenderBlocker,
  type RerenderEdits,
} from "../rerender";
import type { Certificate, CertificateRenderData, UpdateCertificateData } from "../types";

export interface EditDraft {
  certificate_no: string;
  name: string;
  description: string;
  issue_date: string;
  expired_date: string;
  category: string;
}

export type EditField = keyof EditDraft;
export type EditErrors = Partial<Record<EditField, string>>;

export interface CustomEditField {
  id: string;
  label: string;
}

const STANDARD_SKIP_KEYS = new Set([
  "certificate_no",
  "name",
  "nama",
  "description",
  "issue_date",
  "expired_date",
  "score_date",
  "expiry_date",
  "check_number",
  "verify_url",
  "nama_kapital",
]);

function extractCustomFieldsAndValues(
  template: Template | null,
  layout: TemplateLayoutConfig | null,
  renderData: CertificateRenderData | null,
): { fields: CustomEditField[]; values: Record<string, string> } {
  if (!renderData) return { fields: [], values: {} };
  const fields: CustomEditField[] = [];
  const seen = new Set<string>();
  const addField = (id: string, label?: string) => {
    if (!id || STANDARD_SKIP_KEYS.has(id) || seen.has(id)) return;
    seen.add(id);
    fields.push({ id, label: label ?? fieldLabel(id) });
  };

  if (layout) {
    const discovered = issueFields(layout, Boolean(template?.is_dual_template));
    for (const f of [...discovered.custom, ...discovered.scores]) {
      addField(f.id, f.label);
    }
  }
  for (const source of [
    renderData.numberingVars,
    renderData.excelRowData,
    renderData.scoreData,
    renderData.certData,
  ]) {
    if (!source) continue;
    for (const key of Object.keys(source)) {
      addField(key);
    }
  }

  const values: Record<string, string> = {};
  for (const { id } of fields) {
    const raw =
      renderData.numberingVars?.[id] ??
      renderData.scoreData?.[id] ??
      renderData.excelRowData?.[id] ??
      renderData.certData?.[id] ??
      "";
    values[id] = typeof raw === "string" ? raw : String(raw ?? "");
  }
  return { fields, values };
}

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

interface PreviewState {
  front: string | null;
  back: string | null;
  overflowLayerIds: string[];
  rendering: boolean;
  failed: boolean;
}

const EMPTY_PREVIEW: PreviewState = {
  front: null,
  back: null,
  overflowLayerIds: [],
  rendering: false,
  failed: false,
};

const PREVIEW_DEBOUNCE_MS = 700;
const MAX_NAME = 120;
const MAX_NUMBER = 100;
const MAX_DESCRIPTION = 500;

/** Fields that appear on the certificate image; changing only the category needs no re-render. */
const RENDERED_FIELDS: EditField[] = [
  "certificate_no",
  "name",
  "description",
  "issue_date",
  "expired_date",
];

const dateOnly = (value: string | null | undefined) => (value ? value.slice(0, 10) : "");

function toDraft(cert: Certificate): EditDraft {
  return {
    certificate_no: cert.certificate_no,
    name: cert.name,
    description: cert.description ?? "",
    issue_date: dateOnly(cert.issue_date),
    expired_date: dateOnly(cert.expired_date),
    category: cert.category ?? "",
  };
}

const isValidDate = (value: string) => !Number.isNaN(new Date(value).getTime());

/** Validation messages are translation keys; the dialog translates them. */
function validate(draft: EditDraft): EditErrors {
  const errors: EditErrors = {};
  const name = draft.name.trim();
  if (!name) errors.name = "certificates.edit.error.nameRequired";
  else if (name.length > MAX_NAME) errors.name = "certificates.edit.error.nameTooLong";

  const number = draft.certificate_no.trim();
  if (!number) errors.certificate_no = "certificates.edit.error.numberRequired";
  else if (number.length > MAX_NUMBER)
    errors.certificate_no = "certificates.edit.error.numberTooLong";

  if (!draft.issue_date) errors.issue_date = "certificates.edit.error.issueRequired";
  else if (!isValidDate(draft.issue_date))
    errors.issue_date = "certificates.edit.error.dateInvalid";

  if (draft.expired_date) {
    if (!isValidDate(draft.expired_date))
      errors.expired_date = "certificates.edit.error.dateInvalid";
    else if (draft.issue_date && draft.expired_date < draft.issue_date)
      errors.expired_date = "certificates.edit.error.expiredBeforeIssue";
  }
  if (draft.description.length > MAX_DESCRIPTION)
    errors.description = "certificates.edit.error.descriptionTooLong";
  return errors;
}

function toEdits(draft: EditDraft, customValues?: Record<string, string>): RerenderEdits {
  return {
    certificate_no: draft.certificate_no.trim(),
    name: draft.name.trim(),
    description: draft.description,
    issue_date: draft.issue_date,
    expired_date: draft.expired_date,
    ...(customValues ? { customValues } : {}),
  };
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
  const [preview, setPreview] = useState<PreviewState>(EMPTY_PREVIEW);
  const [saving, setSaving] = useState(false);

  const openEdit = useCallback((certificate: Certificate) => {
    setEditing(certificate);
    setDraft(toDraft(certificate));
    setCustomDraft({});
    setTouched({});
    setPreview(EMPTY_PREVIEW);
  }, []);

  const close = useCallback(() => {
    setEditing(null);
    setDraft(null);
    setCustomDraft({});
    setPreview(EMPTY_PREVIEW);
  }, []);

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

  const errors = useMemo(() => (draft ? validate(draft) : {}), [draft]);
  const hasErrors = Object.keys(errors).length > 0;

  const original = useMemo(() => (editing ? toDraft(editing) : null), [editing]);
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

  const setField = useCallback((field: EditField, value: string) => {
    setDraft((d) => (d ? { ...d, [field]: value } : d));
    setTouched((s) => ({ ...s, [field]: true }));
  }, []);

  const setCustomField = useCallback((id: string, value: string) => {
    setCustomDraft((prev) => ({ ...prev, [id]: value }));
  }, []);

  // Live preview of the result: debounced, never uploads, skipped while the form is invalid.
  const previewKey = draft ? JSON.stringify(toEdits(draft, customDraft)) : "";
  useEffect(() => {
    if (!editing || !context || !canRerender || !renderChanged || hasErrors || !draft) return;
    if (!context.template || !context.layout || !context.renderData) return;
    const { template, layout, renderData } = context;
    const edits = toEdits(draft, customChanged ? customDraft : undefined);
    let cancelled = false;
    const timer = setTimeout(async () => {
      setPreview((p) => ({ ...p, rendering: true, failed: false }));
      try {
        const plan = await buildRerenderPlan({
          certificate: editing,
          template,
          layout,
          renderData,
          edits,
        });
        const out = await renderRerenderPreview(plan);
        if (!cancelled) {
          setPreview({
            front: out.front,
            back: out.back,
            overflowLayerIds: [...new Set(out.overflowLayerIds)],
            rendering: false,
            failed: false,
          });
        }
      } catch (err) {
        console.error(
          "[edit-certificate] Preview failed:",
          err instanceof Error ? err.message : err,
        );
        if (!cancelled) setPreview((p) => ({ ...p, rendering: false, failed: true }));
      }
    }, PREVIEW_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // previewKey stands for the edited values; `draft` itself changes on every keystroke.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing, context, canRerender, renderChanged, hasErrors, previewKey]);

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
          edits: toEdits(draft, customChanged ? customDraft : undefined),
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
