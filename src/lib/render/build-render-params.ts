/**
 * Builds `RenderCertificateParams` for one side of a certificate from a layout and the values of
 * one recipient. Pure (no I/O, no DOM), so generation, preview and re-render share one source of
 * truth for "which text ends up on which layer".
 *
 * Front ("certificate") and back ("score") deliberately keep the resolution rules they had when
 * this lived inline in useCertificateGenerate; unifying them is a visible change and belongs in a
 * separate step. The one intended fix: the back side no longer drops `letterSpacing`.
 */

import type { RichText, TextTransform } from "@/types/rich-text";
import type {
  ComputedValue,
  LineLayerConfig,
  PrintLayer,
  QRCodeLayerConfig,
  ShowWhen,
} from "@/types/template-layout";
import { formatDateString } from "@/lib/utils/certificate-formatters";
import { toIsoDate } from "@/lib/utils/excel-import";
import { replaceVariables, replaceVariablesInRichText } from "@/lib/utils/variable-parser";
import { computeValues } from "./computed-values";
import { hasDynamicTextContent } from "./print-mode";
import { isRecipientNameLayer } from "./utils/fit-text";
import { applyTextTransform, applyTextTransformToRichText } from "./utils/text-case";
import { filterPhotoLayers, proxiedTemplateAssetUrl } from "./utils/template-asset-url";
import type {
  RenderCertificateParams,
  RenderLineLayer,
  RenderPhotoLayer,
  RenderQRLayer,
  RenderTextLayer,
} from "./certificate-render";

export type CertificateSide = "certificate" | "score";

/** A text layer as stored in a layout or in the saved template defaults. */
export interface TextLayerSource {
  id: string;
  x?: number;
  y?: number;
  xPercent?: number;
  yPercent?: number;
  fontSize: number;
  color: string;
  fontWeight?: string;
  fontFamily?: string;
  fontStyle?: RenderTextLayer["fontStyle"];
  textTransform?: TextTransform;
  textAlign?: RenderTextLayer["textAlign"];
  maxWidth?: number;
  lineHeight?: number;
  letterSpacing?: number;
  shrinkToFit?: boolean;
  nudge?: { x: number; y: number };
  defaultText?: string;
  useDefaultText?: boolean;
  richText?: RichText;
  hasInlineFormatting?: boolean;
  visible?: boolean;
  layer?: PrintLayer;
  keepColor?: boolean;
  showWhen?: ShowWhen;
}

export type PhotoLayerSource = RenderPhotoLayer & { visible?: boolean };

/** The values of one certificate: everything a layer can be bound to. */
export interface RenderValues {
  memberName: string;
  /** Raw certificate input. Extra keys (e.g. `nilai`) can be bound by layer id or `{variable}`. */
  certData: Record<string, string>;
  /** Final values after numbering and date defaults were applied. */
  final: {
    certificate_no: string;
    description: string;
    issue_date: string;
    expired_date: string;
  };
  dateFormat: string;
  excelRowData?: Record<string, string>;
  scoreData?: Record<string, string>;
  /** Numbering variables, `check_number`, `verify_url`, `nama_kapital`. */
  numberingVars: Record<string, string>;
  /** The layout's `computed` rules: values worked out from the others (average, predicate). */
  computed?: Record<string, ComputedValue>;
  /** Ids of `{variables}` that hold dates: printed in `dateFormat`. */
  dateVariables?: string[];
}

function hasValue(map: Record<string, string> | undefined, key: string): boolean {
  if (!map) return false;
  const v = map[key];
  return v !== undefined && v !== null && String(v).trim() !== "";
}

function ownsKey(map: Record<string, string>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(map, key);
}

/** Data for `{variable}` substitution inside layer text. Later sources win. */
export function buildVariableData(values: RenderValues): Record<string, string> {
  const { certData, final, memberName, dateFormat } = values;
  const nilai = ownsKey(certData, "nilai") ? certData["nilai"] : undefined;
  const given: Record<string, string> = {
    ...certData,
    name: memberName || "",
    nama: memberName || "",
    certificate_no: final.certificate_no || "",
    description: final.description || "",
    nilai: nilai !== undefined && nilai !== null ? String(nilai) : "",
    issue_date: formatDateString(final.issue_date, dateFormat),
    expired_date: final.expired_date ? formatDateString(final.expired_date, dateFormat) : "",
    ...(values.excelRowData || {}),
    ...(values.scoreData || {}),
    ...values.numberingVars,
  };
  // Dates the person gave (form or Excel) as YYYY-MM-DD, then printed in the template's format.
  const dates: Record<string, string> = { issue_date: final.issue_date };
  for (const id of values.dateVariables ?? []) {
    const iso = toIsoDate(String(given[id] ?? ""));
    if (!iso) continue;
    dates[id] = iso;
    given[id] = formatDateString(iso, dateFormat);
  }
  // Computed values only exist for ids the person left empty, so they go last.
  return { ...given, ...computeValues(values.computed, given, dates) };
}

const FRONT_AUTO_IDS = ["name", "certificate_no", "description", "issue_date", "expired_date"];
const BACK_AUTO_IDS = [...FRONT_AUTO_IDS, "score_date", "expiry_date"];

function substitute(
  text: string,
  richText: RichText | undefined,
  variableData: Record<string, string>,
): { text: string; richText: RichText | undefined } {
  if (richText && richText.length > 0) {
    if (richText.some((s) => s.text.includes("{"))) {
      const replaced = replaceVariablesInRichText(richText, variableData);
      return { text: replaced.map((s) => s.text).join(""), richText: replaced };
    }
    return { text, richText };
  }
  if (text && text.includes("{")) return { text: replaceVariables(text, variableData), richText };
  return { text, richText };
}

function frontText(
  layer: TextLayerSource,
  values: RenderValues,
  variableData: Record<string, string>,
) {
  const { excelRowData, scoreData, certData, final, memberName, dateFormat } = values;
  let text = "";
  let richText = layer.richText;
  const isAuto = FRONT_AUTO_IDS.includes(layer.id);
  const fromExcel = hasValue(excelRowData, layer.id);
  const fromScore = hasValue(scoreData, layer.id);
  const fromCert = !isAuto && ownsKey(certData, layer.id);

  if (fromExcel) text = String(excelRowData![layer.id]).trim();
  else if (fromScore) text = String(scoreData![layer.id]).trim();
  else if (fromCert) {
    const raw = certData[layer.id];
    text = raw === undefined || raw === null ? "" : String(raw);
  } else if (isAuto) {
    if (layer.id === "name") text = memberName;
    else if (layer.id === "certificate_no") text = final.certificate_no || "";
    else if (layer.id === "description") text = final.description || "";
    else if (layer.id === "issue_date") text = formatDateString(final.issue_date, dateFormat);
    else if (layer.id === "expired_date")
      text = final.expired_date ? formatDateString(final.expired_date, dateFormat) : "";
  }

  const explicit = fromExcel || fromScore || fromCert || isAuto;
  if (explicit && richText && richText.length > 0) {
    if (!richText.some((s) => s.text.includes("{"))) richText = undefined;
  }
  if (!explicit && !text && layer.defaultText) {
    text = layer.defaultText;
    if (!layer.hasInlineFormatting) richText = undefined;
  }
  return substitute(text, richText, variableData);
}

function backText(
  layer: TextLayerSource,
  values: RenderValues,
  variableData: Record<string, string>,
) {
  const { scoreData, certData, final, memberName, dateFormat } = values;
  let text = "";
  let richText = layer.richText;
  const isAuto = BACK_AUTO_IDS.includes(layer.id);
  const fromScore = hasValue(scoreData, layer.id);
  const fromCert = !isAuto && ownsKey(certData, layer.id);

  if (fromScore) text = String(scoreData![layer.id]).trim();
  else if (fromCert) {
    const raw = certData[layer.id];
    text = raw === undefined || raw === null ? "" : String(raw);
  } else if (isAuto) {
    if (layer.id === "name") text = memberName;
    else if (layer.id === "certificate_no") text = final.certificate_no || "";
    else if (layer.id === "description") text = final.description || "";
    else if (layer.id === "issue_date" || layer.id === "score_date")
      text = formatDateString(final.issue_date, dateFormat);
    else if (layer.id === "expired_date" || layer.id === "expiry_date")
      text = final.expired_date ? formatDateString(final.expired_date, dateFormat) : "";
  }

  const explicit = fromScore || fromCert || isAuto;
  if (explicit && richText && richText.length > 0 && !layer.hasInlineFormatting) {
    if (!richText.some((s) => s.text.includes("{"))) richText = undefined;
  }
  if (!explicit && !text && layer.defaultText) {
    text = layer.defaultText;
    if (!layer.hasInlineFormatting) richText = undefined;
  }
  const resolved = substitute(text, richText, variableData);
  // Plain text that differs from the saved default must not be drawn from stale rich text.
  const richTextWasReplaced = resolved.richText && resolved.richText !== layer.richText;
  if (resolved.text !== layer.defaultText && layer.richText && !richTextWasReplaced) {
    resolved.richText = undefined;
  }
  return resolved;
}

/** Back-side layers were always normalised first: percentages default to 0, not to x/1500. */
function normaliseBackLayer(l: TextLayerSource): TextLayerSource {
  return {
    ...l,
    x: l.xPercent !== undefined ? l.xPercent : l.x || 0,
    y: l.yPercent !== undefined ? l.yPercent : l.y || 0,
    xPercent: l.xPercent !== undefined ? l.xPercent : 0,
    yPercent: l.yPercent !== undefined ? l.yPercent : 0,
    maxWidth: l.maxWidth || 300,
    lineHeight: l.lineHeight || 1.2,
    fontStyle: l.fontStyle || "normal",
    fontWeight: l.fontWeight || "normal",
  };
}

/** Whether a layer with this condition is drawn for these values (see ShowWhen). */
export function isShown(
  showWhen: ShowWhen | undefined,
  variableData: Record<string, string>,
): boolean {
  if (!showWhen) return true;
  const has = (id: string) => String(variableData[id] ?? "").trim() !== "";
  return (showWhen.filled ?? []).every(has) && !(showWhen.empty ?? []).some(has);
}

export function resolveTextLayers(
  layers: TextLayerSource[],
  side: CertificateSide,
  values: RenderValues,
): RenderTextLayer[] {
  const variableData = buildVariableData(values);
  return layers
    .filter((l) => l.visible !== false && isShown(l.showWhen, variableData))
    .map((source) => {
      const layer = side === "score" ? normaliseBackLayer(source) : source;
      const resolved =
        side === "score"
          ? backText(layer, values, variableData)
          : frontText(layer, values, variableData);
      const richText =
        resolved.richText && resolved.richText.length > 0 && layer.hasInlineFormatting
          ? applyTextTransformToRichText(resolved.richText, layer.textTransform)
          : resolved.richText;
      const text =
        richText && richText.length > 0 && layer.hasInlineFormatting
          ? richText.map((s) => s.text).join("")
          : applyTextTransform(resolved.text, layer.textTransform);
      const effectiveLayer: PrintLayer | undefined =
        layer.layer === "preprinted" && hasDynamicTextContent(source) ? "overlay" : layer.layer;
      return {
        id: layer.id,
        text,
        x: layer.x,
        y: layer.y,
        xPercent: layer.xPercent,
        yPercent: layer.yPercent,
        fontSize: layer.fontSize,
        color: layer.color,
        fontWeight: layer.fontWeight,
        fontStyle: layer.fontStyle,
        textTransform: layer.textTransform,
        fontFamily: layer.fontFamily,
        textAlign: layer.textAlign,
        maxWidth: layer.maxWidth,
        lineHeight: layer.lineHeight,
        letterSpacing: layer.letterSpacing,
        shrinkToFit: layer.shrinkToFit ?? isRecipientNameLayer(source),
        nudge: layer.nudge,
        richText,
        hasInlineFormatting: layer.hasInlineFormatting,
        layer: effectiveLayer,
        keepColor: layer.keepColor,
      };
    });
}

export function mapPhotoLayers(
  layers: PhotoLayerSource[] | undefined,
  includeSignatures = true,
): RenderPhotoLayer[] {
  return filterPhotoLayers(layers, includeSignatures).map((l) => ({
    id: l.id,
    type: l.type,
    src: proxiedTemplateAssetUrl(l.src),
    x: l.x,
    y: l.y,
    xPercent: l.xPercent,
    yPercent: l.yPercent,
    width: l.width,
    height: l.height,
    widthPercent: l.widthPercent,
    heightPercent: l.heightPercent,
    zIndex: l.zIndex,
    fitMode: l.fitMode,
    opacity: l.opacity,
    rotation: l.rotation,
    crop: l.crop,
    mask: l.mask,
    layer: l.layer,
  }));
}

export function mapQrLayers(
  layers: QRCodeLayerConfig[] | undefined,
  verifyUrl: string,
): RenderQRLayer[] {
  return (layers || []).map((l) => ({
    id: l.id,
    type: l.type as "qr_code",
    qrData: l.qrData.replace("{{CERTIFICATE_URL}}", verifyUrl),
    x: l.x,
    y: l.y,
    xPercent: l.xPercent,
    yPercent: l.yPercent,
    width: l.width,
    height: l.height,
    widthPercent: l.widthPercent,
    heightPercent: l.heightPercent,
    zIndex: l.zIndex,
    opacity: l.opacity,
    rotation: l.rotation,
    foregroundColor: l.foregroundColor,
    backgroundColor: l.backgroundColor,
    errorCorrectionLevel: l.errorCorrectionLevel,
    margin: l.margin,
    layer: l.layer,
    keepColor: l.keepColor,
  }));
}

/** Line layers to draw; with `variableData`, only those whose `showWhen` matches. */
export function mapLineLayers(
  layers: LineLayerConfig[] | undefined,
  variableData?: Record<string, string>,
): RenderLineLayer[] {
  return (layers || [])
    .filter((l) => l.visible !== false && (!variableData || isShown(l.showWhen, variableData)))
    .map((l) => ({
      id: l.id,
      xPercent: l.xPercent,
      yPercent: l.yPercent,
      widthPercent: l.widthPercent,
      ...(l.heightPercent ? { heightPercent: l.heightPercent } : {}),
      thickness: l.thickness,
      color: l.color,
      layer: l.layer,
      keepColor: l.keepColor,
    }));
}

export interface BuildSideInput {
  side: CertificateSide;
  templateId: string;
  templateName: string;
  templateImageUrl: string;
  textLayers: TextLayerSource[];
  photoLayers?: PhotoLayerSource[];
  qrLayers?: QRCodeLayerConfig[];
  lineLayers?: LineLayerConfig[];
  values: RenderValues;
  verifyUrl: string;
  /** Pass `usesLegacyAdjustments(layout)`; false for layouts that carry explicit `nudge` values. */
  legacyAdjustments?: boolean;
  /** Whether to draw `type: "signature"` photo layers (default: true). */
  includeSignatures?: boolean;
}

export function buildSideRenderParams(input: BuildSideInput): RenderCertificateParams {
  return {
    templateImageUrl: input.templateImageUrl,
    textLayers: resolveTextLayers(input.textLayers, input.side, input.values),
    photoLayers: mapPhotoLayers(input.photoLayers, input.includeSignatures ?? true),
    qrLayers: mapQrLayers(input.qrLayers, input.verifyUrl),
    lineLayers: mapLineLayers(input.lineLayers, buildVariableData(input.values)),
    templateId: input.templateId,
    templateName: input.templateName,
    ...(input.legacyAdjustments === false ? { legacyAdjustments: false } : {}),
  };
}
