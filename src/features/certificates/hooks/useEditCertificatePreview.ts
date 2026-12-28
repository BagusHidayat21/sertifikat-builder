"use client";
import { useCallback, useEffect, useState } from "react";
import type { Template } from "@/features/templates";
import type { TemplateLayoutConfig } from "@/types/template-layout";
import { toRerenderEdits, type EditDraft } from "../edit-draft";
import { buildRerenderPlan, renderRerenderPreview } from "../rerender";
import type { Certificate, CertificateRenderData } from "../types";

export interface PreviewState {
  front: string | null;
  back: string | null;
  overflowLayerIds: string[];
  rendering: boolean;
  failed: boolean;
}

export const EMPTY_PREVIEW: PreviewState = {
  front: null,
  back: null,
  overflowLayerIds: [],
  rendering: false,
  failed: false,
};

const PREVIEW_DEBOUNCE_MS = 700;

interface UseEditCertificatePreviewOptions {
  editing: Certificate | null;
  template: Template | null;
  layout: TemplateLayoutConfig | null;
  renderData: CertificateRenderData | null;
  canRerender: boolean;
  renderChanged: boolean;
  hasErrors: boolean;
  draft: EditDraft | null;
  customDraft: Record<string, string>;
  customChanged: boolean;
}

/**
 * Debounced live preview of certificate re-render edits. Never uploads; skipped while invalid.
 */
export function useEditCertificatePreview({
  editing,
  template,
  layout,
  renderData,
  canRerender,
  renderChanged,
  hasErrors,
  draft,
  customDraft,
  customChanged,
}: UseEditCertificatePreviewOptions) {
  const [preview, setPreview] = useState<PreviewState>(EMPTY_PREVIEW);

  const resetPreview = useCallback(() => {
    setPreview(EMPTY_PREVIEW);
  }, []);

  const previewKey = draft ? JSON.stringify(toRerenderEdits(draft, customDraft, true)) : "";

  useEffect(() => {
    if (!editing || !template || !layout || !renderData) return;
    if (!canRerender || !renderChanged || hasErrors || !draft) return;

    const edits = toRerenderEdits(draft, customDraft, customChanged);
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
  }, [editing, template, layout, renderData, canRerender, renderChanged, hasErrors, previewKey]);

  return { preview, resetPreview };
}
