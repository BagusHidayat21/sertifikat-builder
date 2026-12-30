import type { QRCodeLayerConfig, TextLayerConfig } from "@/types/template-layout";

export interface SystemVariableDef {
  key: string;
  token: string;
  labelKey: string;
  readOnly: boolean;
  sample: string;
}

/**
 * Built-in variables insertable with one click in the Template Editor.
 * Variables with `readOnly: true` are always computed by the system at issuance time
 * and cannot be overridden manually or via Excel columns.
 */
export const SYSTEM_VARIABLES: readonly SystemVariableDef[] = [
  {
    key: "check_number",
    token: "{check_number}",
    labelKey: "configure.var.checkNumber",
    readOnly: true,
    sample: "VSDFFESZV3",
  },
  {
    key: "certificate_no",
    token: "{certificate_no}",
    labelKey: "configure.var.certificateNo",
    readOnly: false,
    sample: "CERT/2026/0001",
  },
  {
    key: "name",
    token: "{name}",
    labelKey: "configure.var.name",
    readOnly: false,
    sample: "Rina Kartika Sari",
  },
  {
    key: "nama_kapital",
    token: "{nama_kapital}",
    labelKey: "configure.var.nameUpper",
    readOnly: true,
    sample: "RINA KARTIKA SARI",
  },
  {
    key: "issue_date",
    token: "{issue_date}",
    labelKey: "configure.var.issueDate",
    readOnly: false,
    sample: "30 Desember 2026",
  },
  {
    key: "expired_date",
    token: "{expired_date}",
    labelKey: "configure.var.expiredDate",
    readOnly: false,
    sample: "30 Desember 2029",
  },
  {
    key: "verify_url",
    token: "{verify_url}",
    labelKey: "configure.var.verifyUrl",
    readOnly: true,
    sample: "certivo.cloud/verify/VSDFFESZV3",
  },
];

const SYSTEM_SAMPLE_MAP = new Map(SYSTEM_VARIABLES.map((v) => [v.key, v.sample]));

/**
 * Replaces known built-in `{token}` placeholders with realistic sample values for canvas preview.
 * Does not mutate stored layer text.
 */
export function replaceSystemPreviewTokens(text: string): string {
  if (!text || !text.includes("{")) return text;
  return text.replace(/\{(\w+)\}/g, (match, key: string) => SYSTEM_SAMPLE_MAP.get(key) ?? match);
}

/** True when a text layer represents or embeds the given token key (`{key}` or exact layer id). */
export function layerContainsToken(
  layer: { id?: string; defaultText?: string; richText?: ReadonlyArray<{ text: string }> },
  tokenKey: string,
): boolean {
  if (layer.id === tokenKey) return true;
  const token = `{${tokenKey}}`;
  if (layer.defaultText?.includes(token)) return true;
  return Boolean(layer.richText?.some((span) => span.text.includes(token)));
}

/** True when any layer on the side displays `{check_number}`. */
export function hasCheckNumberTextLayer(
  layers: ReadonlyArray<{
    id?: string;
    defaultText?: string;
    richText?: ReadonlyArray<{ text: string }>;
  }>,
): boolean {
  return layers.some((layer) => layerContainsToken(layer, "check_number"));
}

/** Computes a centered `{check_number}` text layer position directly beneath a QR code layer. */
export function computeCheckCodePositionBelowQR(
  qr: QRCodeLayerConfig,
  dims: { width: number; height: number },
): { x: number; y: number; xPercent: number; yPercent: number } {
  const safeW = Math.max(1, dims.width);
  const safeH = Math.max(1, dims.height);
  const qrXPercent = qr.xPercent ?? qr.x / safeW;
  const qrYPercent = qr.yPercent ?? qr.y / safeH;
  const qrWPercent = qr.widthPercent ?? qr.width / safeW;
  const qrHPercent = qr.heightPercent ?? qr.height / safeH;

  const centerXPercent = Math.min(0.96, Math.max(0.04, qrXPercent + qrWPercent / 2));
  const belowYPercent = Math.min(0.96, Math.max(0.04, qrYPercent + qrHPercent + 0.022));

  return {
    x: Math.round(centerXPercent * safeW),
    y: Math.round(belowYPercent * safeH),
    xPercent: centerXPercent,
    yPercent: belowYPercent,
  };
}

/** Creates a ready-to-use centered `{check_number}` text layer positioned neatly under `qr`. */
export function buildCheckNumberLayerBelowQR(
  qr: QRCodeLayerConfig,
  dims: { width: number; height: number },
  id = "check_number",
): TextLayerConfig {
  const pos = computeCheckCodePositionBelowQR(qr, dims);
  const fontSize = Math.max(12, Math.round(dims.height * 0.015));
  return {
    id,
    x: pos.x,
    y: pos.y,
    xPercent: pos.xPercent,
    yPercent: pos.yPercent,
    fontSize,
    fontSizePercent: 1.5,
    color: "#1f1f1f",
    fontWeight: "bold",
    fontFamily: "Open Sans",
    textAlign: "center",
    lineHeight: 1.2,
    letterSpacing: 1,
    visible: true,
    defaultText: "{check_number}",
    useDefaultText: true,
    layer: "overlay",
  };
}
