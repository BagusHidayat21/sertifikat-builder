import type { QRCodeLayerConfig, TextLayerConfig } from "@/types/template-layout";
import { STANDARD_CANVAS_WIDTH, STANDARD_CANVAS_HEIGHT } from "@/lib/constants/canvas";
import { buildCheckNumberLayerBelowQR } from "../../system-variables";
import { TextLayer } from "./types";

export function ensureFontSizePercent(
  layer: Partial<TextLayerConfig>,
  templateHeight: number,
): TextLayerConfig {
  const fontSizePercent =
    layer.fontSizePercent !== undefined
      ? layer.fontSizePercent
      : ((layer.fontSize || 24) / templateHeight) * 100;
  return { ...layer, fontSizePercent } as TextLayerConfig;
}

export function buildDefaultQRLayers(w: number, h: number): QRCodeLayerConfig[] {
  const safeW = Math.max(1, w);
  const safeH = Math.max(1, h);
  const size = Math.round(safeW * 0.1);
  return [
    {
      id: "qr_verify",
      type: "qr_code",
      qrData: "{{CERTIFICATE_URL}}",
      errorCorrectionLevel: "M",
      x: Math.round(safeW * 0.84),
      y: Math.round(safeH * 0.77),
      xPercent: 0.84,
      yPercent: 0.77,
      width: size,
      height: size,
      widthPercent: size / safeW,
      heightPercent: size / safeH,
      foregroundColor: "#1f1f1f",
      backgroundColor: "#FFFFFF",
      margin: 0,
      zIndex: 50,
      opacity: 1,
      rotation: 0,
      maintainAspectRatio: true,
      visible: true,
      layer: "overlay",
    },
  ];
}

export function buildDefaultCertLayers(w: number, h: number): TextLayerConfig[] {
  const [defaultQr] = buildDefaultQRLayers(w, h);
  return [
    {
      id: "name",
      x: Math.round(w * 0.5),
      y: Math.round(h * 0.5),
      xPercent: 0.5,
      yPercent: 0.5,
      fontSize: 48,
      fontSizePercent: (48 / h) * 100,
      color: "#000000",
      fontWeight: "bold",
      fontFamily: "Arial",
      textAlign: "center",
      maxWidth: Math.round(w * 0.15),
      lineHeight: 1.2,
      visible: true,
    },
    {
      id: "certificate_no",
      x: Math.round(w * 0.1),
      y: Math.round(h * 0.1),
      xPercent: 0.1,
      yPercent: 0.1,
      fontSize: 26,
      fontSizePercent: (26 / h) * 100,
      color: "#000000",
      fontWeight: "normal",
      fontFamily: "Arial",
      maxWidth: Math.round(w * 0.1),
      lineHeight: 1.2,
      visible: true,
    },
    {
      id: "issue_date",
      x: Math.round(w * 0.7),
      y: Math.round(h * 0.85),
      xPercent: 0.7,
      yPercent: 0.85,
      fontSize: 26,
      fontSizePercent: (26 / h) * 100,
      color: "#000000",
      fontWeight: "normal",
      fontFamily: "Arial",
      maxWidth: Math.round(w * 0.1),
      lineHeight: 1.2,
      visible: true,
    },
    {
      id: "description",
      x: Math.round(w * 0.5),
      y: Math.round(h * 0.65),
      xPercent: 0.5,
      yPercent: 0.65,
      fontSize: 30,
      fontSizePercent: (30 / h) * 100,
      color: "#000000",
      fontWeight: "normal",
      fontFamily: "Arial",
      textAlign: "center",
      maxWidth: Math.round(w * 0.2),
      lineHeight: 1.4,
      visible: true,
      defaultText: "Penghargaan diberikan kepada yang bersangkutan atas dedikasi dan kontribusinya",
      useDefaultText: true,
    },
    buildCheckNumberLayerBelowQR(defaultQr, { width: w, height: h }),
  ];
}

export function buildDefaultScoreLayers(w: number, h: number): TextLayerConfig[] {
  return [
    {
      id: "name",
      x: Math.round(w * 0.5),
      y: Math.round(h * 0.5),
      xPercent: 0.5,
      yPercent: 0.5,
      fontSize: 48,
      color: "#000000",
      fontWeight: "bold",
      fontFamily: "Arial",
      textAlign: "center",
      maxWidth: Math.round(w * 0.8),
      lineHeight: 1.2,
      visible: true,
    },
    {
      id: "issue_date",
      x: Math.round(w * 0.7),
      y: Math.round(h * 0.85),
      xPercent: 0.7,
      yPercent: 0.85,
      fontSize: 20,
      fontSizePercent: (20 / h) * 100,
      color: "#000000",
      fontWeight: "normal",
      fontFamily: "Arial",
      maxWidth: Math.round(w * 0.2),
      lineHeight: 1.2,
      visible: true,
    },
  ];
}

export function normalizeLayers(
  layers: TextLayer[],
  dims: { width: number; height: number },
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _isDescription = false,
): TextLayer[] {
  return layers.map((layer) => {
    const xPercent =
      layer.xPercent !== undefined && layer.xPercent !== null
        ? layer.xPercent
        : (layer.x || 0) / (dims.width || STANDARD_CANVAS_WIDTH);
    const yPercent =
      layer.yPercent !== undefined && layer.yPercent !== null
        ? layer.yPercent
        : (layer.y || 0) / (dims.height || STANDARD_CANVAS_HEIGHT);
    const x = Math.round(xPercent * dims.width);
    const y = Math.round(yPercent * dims.height);
    return {
      ...ensureFontSizePercent(
        {
          ...layer,
          x,
          y,
          xPercent,
          yPercent,
          maxWidth: layer.maxWidth || 300,
          lineHeight: layer.lineHeight || 1.2,
        },
        dims.height,
      ),
      ...(layer.id === "description"
        ? {
            defaultText:
              layer.defaultText ||
              "Penghargaan diberikan kepada yang bersangkutan atas dedikasi dan kontribusinya",
            useDefaultText: true,
          }
        : {}),
    };
  });
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function collectLayerText(layer: Pick<TextLayerConfig, "defaultText" | "richText">): string {
  const parts: string[] = [];
  if (layer.defaultText) parts.push(layer.defaultText);
  if (layer.richText?.length) {
    parts.push(layer.richText.map((span) => span.text).join(""));
  }
  return parts.join("\n");
}

function hasFieldOrVariable(
  layers: ReadonlyArray<Pick<TextLayerConfig, "id" | "defaultText" | "richText">>,
  candidates: ReadonlyArray<string>,
): boolean {
  const lowerIds = new Set(candidates.map((c) => c.toLowerCase()));
  const patterns = candidates.map((name) => new RegExp(`\\{${escapeRegExp(name)}\\}`, "i"));

  return layers.some((layer) => {
    if (lowerIds.has(layer.id.toLowerCase())) return true;
    const text = collectLayerText(layer);
    if (!text) return false;
    return patterns.some((re) => re.test(text));
  });
}

export interface RequiredFieldOptions {
  /** Custom date variable configured in layout_config.issueDateFrom (e.g. "selesai_tanggal"). */
  issueDateFrom?: string;
}

/**
 * Checks whether the core certificate fields (`name`, `certificate_no`, `issue_date`) are present
 * on the front side. Supports both legacy layer IDs and v1.1 `{variable}` placeholders
 * (`{name}`, `{nama}`, `{nama_kapital}`, `{certificate_no}`, `{issue_date}`, `{issueDateFrom}`).
 */
export function findMissingRequiredFields(
  layers: ReadonlyArray<Pick<TextLayerConfig, "id" | "defaultText" | "richText">>,
  options: RequiredFieldOptions = {},
): string[] {
  const checks: Array<{ field: string; candidates: string[] }> = [
    { field: "name", candidates: ["name", "nama", "nama_kapital"] },
    { field: "certificate_no", candidates: ["certificate_no"] },
    {
      field: "issue_date",
      candidates: options.issueDateFrom ? ["issue_date", options.issueDateFrom] : ["issue_date"],
    },
  ];

  return checks
    .filter(({ candidates }) => !hasFieldOrVariable(layers, candidates))
    .map(({ field }) => field);
}
