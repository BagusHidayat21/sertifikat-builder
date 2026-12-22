/**
 * Pure bucket-scoped Supabase Storage path extraction and validation helpers.
 * Kept separate from DB/Storage cleanup queries so pure callers never pull client code.
 */

export type StorageBucket = "certificates" | "templates" | "tenants" | "profile";

const ALL_BUCKETS: readonly StorageBucket[] = ["certificates", "templates", "tenants", "profile"];

/** Matches any Supabase Storage endpoint pathname regardless of bucket. */
const ANY_STORAGE_ENDPOINT_PATH_RE = /^\/storage\/v1\/(?:object|render\/image)\//;

/** Matches any URI scheme (http:, https:, data:, blob:, javascript:, etc.). */
const SCHEME_RE = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;

/**
 * Shared/system paths inside the `templates` bucket that must never be deleted automatically
 * when editing or deleting an individual template.
 */
const PROTECTED_TEMPLATE_PREFIXES = ["signatures/", "qr/"] as const;
const PROTECTED_TEMPLATE_FILES = new Set(["expired.png"]);

/** Validates and normalizes an object path inside a bucket (no empty segments, `.` or `..`). */
function normalizeBucketPath(rawPath: string): string | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(rawPath);
  } catch {
    return null;
  }

  if (!decoded || decoded.includes("\\") || decoded.includes("\0")) return null;

  const segments = decoded.split("/");
  if (segments.some((part) => part === "" || part === "." || part === "..")) return null;

  return segments.join("/");
}

function storageEndpointPattern(bucket: StorageBucket): RegExp {
  return new RegExp(
    `^/storage/v1/(?:object|render/image)/(?:public|sign|authenticated)/${bucket}/(.+)$`,
  );
}

/**
 * Extracts a safe relative object path inside `bucket` from a stored URL or relative path.
 * Strictly ignores other buckets, external non-storage URLs (e.g. Google avatars),
 * protocol-relative URLs, `data:`/`blob:` URLs, local public paths (e.g. `/template/...`),
 * and path traversals.
 */
export function bucketStoragePathOf(bucket: StorageBucket, raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith("//")) return null;

  const bucketEndpointRe = storageEndpointPattern(bucket);

  if (SCHEME_RE.test(trimmed)) {
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      return null;
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    // Match against the raw pathname before URL dot-segment normalization so `./` and `../` are rejected.
    const rawPathnameMatch = /^https?:\/\/[^/?#]+(\/[^?#]*)/i.exec(trimmed);
    if (!rawPathnameMatch) return null;
    const match = bucketEndpointRe.exec(rawPathnameMatch[1]);
    return match ? normalizeBucketPath(match[1]) : null;
  }

  const withoutQuery = trimmed.split(/[?#]/, 1)[0];
  if (!withoutQuery) return null;

  const storageMatch = bucketEndpointRe.exec(withoutQuery);
  if (storageMatch) {
    return normalizeBucketPath(storageMatch[1]);
  }
  if (ANY_STORAGE_ENDPOINT_PATH_RE.test(withoutQuery)) {
    return null;
  }

  if (withoutQuery.startsWith("/")) {
    const prefix = `/${bucket}/`;
    if (!withoutQuery.startsWith(prefix)) return null;
    return normalizeBucketPath(withoutQuery.slice(prefix.length));
  }

  const normalized = normalizeBucketPath(withoutQuery);
  if (!normalized) return null;

  const [firstSegment, ...rest] = normalized.split("/");
  if (firstSegment === bucket) {
    return rest.length > 0 ? rest.join("/") : null;
  }
  if (ALL_BUCKETS.includes(firstSegment as StorageBucket)) {
    return null;
  }

  return normalized;
}

/** Deduplicated object paths inside `bucket` extracted from stored URLs or paths. */
export function bucketStoragePathsOf(bucket: StorageBucket, values: readonly unknown[]): string[] {
  const paths = new Set<string>();
  for (const value of values) {
    const path = bucketStoragePathOf(bucket, value);
    if (path) paths.add(path);
  }
  return [...paths];
}

/**
 * Returns paths referenced in `previousValues` that are no longer referenced in `nextValues`.
 */
export function replacedBucketStoragePaths(
  bucket: StorageBucket,
  previousValues: readonly unknown[],
  nextValues: readonly unknown[],
): string[] {
  const nextPaths = new Set(bucketStoragePathsOf(bucket, nextValues));
  return bucketStoragePathsOf(bucket, previousValues).filter((path) => !nextPaths.has(path));
}

/** True when a path in the `templates` bucket is a shared/system asset that should stay untouched. */
export function isProtectedTemplateAssetPath(path: string): boolean {
  if (PROTECTED_TEMPLATE_FILES.has(path)) return true;
  return PROTECTED_TEMPLATE_PREFIXES.some((prefix) => path.startsWith(prefix));
}

export interface TemplateStorageRow {
  image_path?: string | null;
  preview_image_path?: string | null;
  thumbnail_path?: string | null;
  preview_thumbnail_path?: string | null;
  certificate_thumbnail_path?: string | null;
  certificate_image_url?: string | null;
  score_image_url?: string | null;
  layout_config?: unknown;
}

/** All columns needed to inspect every `templates`-bucket asset referenced by a template row. */
export const TEMPLATE_STORAGE_COLUMNS =
  "image_path, preview_image_path, thumbnail_path, preview_thumbnail_path, certificate_thumbnail_path, certificate_image_url, score_image_url, layout_config";

/** Collects raw URL/path references inside a template's `layout_config` JSONB. */
export function collectTemplateLayoutValues(layoutConfig: unknown): string[] {
  if (!layoutConfig || typeof layoutConfig !== "object") return [];
  const layout = layoutConfig as {
    certificate?: { photoLayers?: Array<{ src?: unknown; storagePath?: unknown }> };
    score?: { photoLayers?: Array<{ src?: unknown; storagePath?: unknown }> };
    pdfBackground?: {
      certificate?: { url?: unknown };
      score?: { url?: unknown };
    };
  };

  const values: string[] = [];
  const add = (val: unknown) => {
    if (typeof val === "string" && val.trim()) values.push(val);
  };

  for (const side of [layout.certificate, layout.score]) {
    for (const layer of side?.photoLayers ?? []) {
      add(layer?.src);
      add(layer?.storagePath);
    }
  }
  add(layout.pdfBackground?.certificate?.url);
  add(layout.pdfBackground?.score?.url);
  return values;
}

/** Collects every deduplicated `templates`-bucket storage path referenced by a template row. */
export function collectTemplateStoragePaths(row: TemplateStorageRow | null | undefined): string[] {
  if (!row) return [];
  return bucketStoragePathsOf("templates", [
    row.image_path,
    row.preview_image_path,
    row.thumbnail_path,
    row.preview_thumbnail_path,
    row.certificate_thumbnail_path,
    row.certificate_image_url,
    row.score_image_url,
    ...collectTemplateLayoutValues(row.layout_config),
  ]);
}
