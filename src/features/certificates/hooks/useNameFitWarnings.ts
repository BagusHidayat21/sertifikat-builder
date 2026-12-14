"use client";

import { useEffect, useState } from "react";
import { fitLayerSingleLine, isRecipientNameLayer } from "@/lib/render/utils/fit-text";
import { loadFontsForTextLayers } from "@/lib/render/utils/font-loader";
import { applyTextTransform } from "@/lib/render/utils/text-case";
import { replaceVariables } from "@/lib/utils/variable-parser";
import type { TemplateLayoutConfig, TextLayerConfig } from "@/types/template-layout";

export interface NameFitCandidate {
  /** 1-based data row number for sheet sources, or null for saved/manual recipients. */
  row: number | null;
  name: string;
}

export interface NameFitWarning {
  row: number | null;
  name: string;
  truncatedText: string;
}

function collectNameLayers(
  layout: TemplateLayoutConfig | null | undefined,
  dual: boolean,
): TextLayerConfig[] {
  if (!layout) return [];
  const front = (layout.certificate?.textLayers ?? []).filter(
    (l) => l.visible !== false && isRecipientNameLayer(l) && !(l.richText && l.hasInlineFormatting),
  );
  const back = dual
    ? (layout.score?.textLayers ?? []).filter(
        (l) =>
          l.visible !== false && isRecipientNameLayer(l) && !(l.richText && l.hasInlineFormatting),
      )
    : [];
  return [...front, ...back];
}

function renderedNameText(layer: TextLayerConfig, name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "";
  const raw =
    layer.defaultText && layer.defaultText.includes("{")
      ? replaceVariables(layer.defaultText, {
          name: trimmed,
          nama: trimmed,
          nama_kapital: trimmed.toLocaleUpperCase("id-ID"),
        })
      : trimmed;
  return applyTextTransform(raw, layer.textTransform);
}

/**
 * Checks whether any recipient name still overflows a template's name layer after shrinking to
 * `MIN_FIT_FONT_SIZE` (and therefore will be truncated with an ellipsis), using the exact same
 * font measurement and `fitLayerSingleLine` logic as preview and final PNG/PDF rendering.
 */
export function useNameFitWarnings(
  layout: TemplateLayoutConfig | null | undefined,
  dual: boolean,
  candidates: NameFitCandidate[],
): NameFitWarning[] {
  const [warnings, setWarnings] = useState<NameFitWarning[]>([]);
  const layers = collectNameLayers(layout, dual);
  const nonEmpty = candidates.filter((c) => c.name.trim().length > 0);
  const hasInputs = layers.length > 0 && nonEmpty.length > 0;

  useEffect(() => {
    if (!hasInputs) return;
    const activeLayers = collectNameLayers(layout, dual);
    const activeCandidates = candidates.filter((c) => c.name.trim().length > 0);

    let cancelled = false;
    void loadFontsForTextLayers(activeLayers.map((l) => ({ fontFamily: l.fontFamily }))).then(
      () => {
        if (cancelled) return;
        const found: NameFitWarning[] = [];
        for (const candidate of activeCandidates) {
          for (const layer of activeLayers) {
            const text = renderedNameText(layer, candidate.name);
            const fitted = fitLayerSingleLine({
              text,
              maxWidth: layer.maxWidth || 300,
              fontSize: Math.max(1, layer.fontSize || 16),
              fontFamily: layer.fontFamily,
              fontWeight: layer.fontWeight,
              fontStyle: layer.fontStyle,
              letterSpacing: layer.letterSpacing,
            });
            if (fitted.truncated) {
              found.push({
                row: candidate.row,
                name: candidate.name.trim(),
                truncatedText: fitted.text,
              });
              break;
            }
          }
        }
        setWarnings(found);
      },
    );

    return () => {
      cancelled = true;
    };
  }, [hasInputs, layout, dual, candidates]);

  return hasInputs ? warnings : [];
}
