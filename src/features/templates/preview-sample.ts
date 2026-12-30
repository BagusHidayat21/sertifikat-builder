/**
 * Sample values for the layout preview: the editor's own preview texts where the user typed
 * them, otherwise believable stand-ins, so the preview looks like a real issued certificate
 * instead of showing empty fields or raw `{variables}`. Pure: no DOM, no I/O.
 */

import type { RenderValues, TextLayerSource } from "@/lib/render/build-render-params";

const AUTO_IDS = new Set([
  "name",
  "certificate_no",
  "description",
  "issue_date",
  "expired_date",
  "score_date",
  "expiry_date",
]);

const SAMPLE_SCORES = ["85", "90", "78", "88", "92", "81", "87", "84"];

export const PREVIEW_SAMPLE = {
  name: "Rina Kartika Sari",
  certificateNo: "CERT/2026/0001",
  checkNumber: "VSDFFESZV3",
  description: "Telah menyelesaikan program dengan baik",
  dateFormat: "dd-mm-yyyy",
} as const;

/** Every `{variable}` used in the layers' texts, in order of first use. */
export function layerVariables(layers: TextLayerSource[]): string[] {
  const found: string[] = [];
  for (const layer of layers) {
    const texts = [layer.defaultText ?? "", ...(layer.richText ?? []).map((span) => span.text)];
    for (const text of texts) {
      for (const match of text.matchAll(/\{(\w+)\}/g)) {
        if (!found.includes(match[1])) found.push(match[1]);
      }
    }
  }
  return found;
}

/** A stand-in for a variable nobody filled in: totals and scores get numbers, the rest a label. */
export function sampleFor(variable: string, index: number): string {
  const key = variable.toLowerCase();
  if (key.includes("total") || key.includes("rata")) return "86,5";
  if (key.includes("bobot") || key.includes("weight")) return `${[30, 30, 40][index % 3]}%`;
  if (/skor|score|nilai|grade/.test(key)) return SAMPLE_SCORES[index % SAMPLE_SCORES.length];
  if (key.includes("predikat")) return "Sangat Baik";
  return variable.replace(/_/g, " ");
}

function addYears(isoDate: string, years: number): string {
  const [y, m, d] = isoDate.split("-");
  return `${Number(y) + years}-${m}-${d}`;
}

interface PreviewValuesInput {
  /** All text layers of both sides, to find which variables need a value. */
  layers: TextLayerSource[];
  /** Texts typed into the editor's preview fields, by layer id. */
  previewTexts: Record<string, string>;
  /** Today as YYYY-MM-DD. */
  today: string;
  verifyUrl: string;
}

/** The values one sample recipient would have, ready for `buildSideRenderParams`. */
export function buildPreviewValues({
  layers,
  previewTexts,
  today,
  verifyUrl,
}: PreviewValuesInput): RenderValues {
  const typed = (id: string) => previewTexts[id]?.trim() || "";
  const certData: Record<string, string> = {};

  layerVariables(layers).forEach((variable, index) => {
    if (!AUTO_IDS.has(variable)) certData[variable] = sampleFor(variable, index);
  });
  // A custom layer bound by its id (no `{}` in its text) shows its typed text or its default.
  for (const layer of layers) {
    if (AUTO_IDS.has(layer.id)) continue;
    const value = typed(layer.id);
    if (value) certData[layer.id] = value;
  }

  const name = typed("name") || PREVIEW_SAMPLE.name;
  return {
    memberName: name,
    certData,
    final: {
      certificate_no: typed("certificate_no") || PREVIEW_SAMPLE.certificateNo,
      description: typed("description") || PREVIEW_SAMPLE.description,
      issue_date: today,
      expired_date: addYears(today, 3),
    },
    dateFormat: PREVIEW_SAMPLE.dateFormat,
    numberingVars: {
      check_number: PREVIEW_SAMPLE.checkNumber,
      verify_url: verifyUrl,
      nama_kapital: name.toUpperCase(),
    },
  };
}
