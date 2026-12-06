/**
 * Pure helpers for duplicating a certificate template independently of the original:
 * default copy naming and rewriting `templates`-bucket asset references inside `layout_config`.
 */

import type { TemplateLayoutConfig } from "@/types/template-layout";

const DEFAULT_COPY_SUFFIX = " (Salinan)";
const MAX_TEMPLATE_NAME_LENGTH = 200;

/**
 * Builds the default name of a duplicated template (`"<original> (Salinan)"`),
 * trimming cleanly when the original name is close to the 200-character limit.
 */
export function buildDuplicateName(
  originalName: string,
  suffix: string = DEFAULT_COPY_SUFFIX,
  maxLength: number = MAX_TEMPLATE_NAME_LENGTH,
): string {
  const base = originalName.trim() || "Template";
  const maxBase = Math.max(1, maxLength - suffix.length);
  const clipped = base.length > maxBase ? base.slice(0, maxBase).trimEnd() : base;
  return `${clipped}${suffix}`;
}

export interface StorageRef {
  /** Path inside the `templates` storage bucket (no leading slash or traversal). */
  path: string;
  /** True when the original value was a full public HTTP(S) URL rather than a bare path. */
  isUrl: boolean;
}

/**
 * Extracts a safe relative path inside the `templates` bucket from either a public URL or a
 * stored bucket path. Returns null for external URLs, local `/template/...` paths, or traversal.
 */
export function extractTemplatesBucketPath(value: string | null | undefined): StorageRef | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  const urlMatch = /\/storage\/v1\/object\/public\/templates\/([^?#]+)/.exec(trimmed);
  if (urlMatch) {
    const decoded = safeDecodePath(urlMatch[1]);
    return decoded ? { path: decoded, isUrl: true } : null;
  }

  if (/^https?:/i.test(trimmed) || trimmed.startsWith("/")) return null;
  const safe = safeDecodePath(trimmed);
  return safe ? { path: safe, isUrl: false } : null;
}

function safeDecodePath(raw: string): string | null {
  try {
    const decoded = decodeURIComponent(raw);
    if (!decoded || decoded.includes("..") || decoded.startsWith("/") || decoded.includes("\\")) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

const ALLOWED_ASSET_EXTENSIONS = new Set(["png", "jpg", "jpeg", "webp", "pdf"]);

/** Lowercase file extension of a storage path, falling back to `"png"` when unrecognized. */
export function assetExtension(path: string): string {
  const raw = path.split(".").pop()?.toLowerCase() ?? "";
  return ALLOWED_ASSET_EXTENSIONS.has(raw) ? raw : "png";
}

/** Collects every unique asset URL inside `layout_config` (photo layers and vector PDF backgrounds). */
export function collectLayoutAssetUrls(layout: TemplateLayoutConfig | null | undefined): string[] {
  if (!layout) return [];
  const urls = new Set<string>();
  for (const layer of layout.certificate?.photoLayers ?? []) {
    if (layer.src) urls.add(layer.src);
  }
  for (const layer of layout.score?.photoLayers ?? []) {
    if (layer.src) urls.add(layer.src);
  }
  if (layout.pdfBackground?.certificate?.url) urls.add(layout.pdfBackground.certificate.url);
  if (layout.pdfBackground?.score?.url) urls.add(layout.pdfBackground.score.url);
  return [...urls];
}

/**
 * Returns a deep clone of `layout` with every `templates`-bucket asset URL remapped via `remapUrl`,
 * leaving the original object completely untouched.
 */
export function cloneLayoutConfig(
  layout: TemplateLayoutConfig | null | undefined,
  remapUrl: (url: string) => string,
  savedAt: string,
): TemplateLayoutConfig | null {
  if (!layout) return null;
  const copy = structuredClone(layout);
  if (copy.certificate?.photoLayers) {
    copy.certificate.photoLayers = copy.certificate.photoLayers.map((layer) => ({
      ...layer,
      src: layer.src ? remapUrl(layer.src) : layer.src,
    }));
  }
  if (copy.score?.photoLayers) {
    copy.score.photoLayers = copy.score.photoLayers.map((layer) => ({
      ...layer,
      src: layer.src ? remapUrl(layer.src) : layer.src,
    }));
  }
  if (copy.pdfBackground?.certificate?.url) {
    copy.pdfBackground.certificate = {
      ...copy.pdfBackground.certificate,
      url: remapUrl(copy.pdfBackground.certificate.url),
    };
  }
  if (copy.pdfBackground?.score?.url) {
    copy.pdfBackground.score = {
      ...copy.pdfBackground.score,
      url: remapUrl(copy.pdfBackground.score.url),
    };
  }
  copy.lastSavedAt = savedAt;
  return copy;
}
