/**
 * Bucket-scoped Supabase Storage path extraction and safe old-file cleanup helpers.
 *
 * Pure path logic lives here alongside minimal structural client helpers so API routes
 * (`getSupabaseAdmin`), Server Actions (`createSessionServerClient`), and browser mutations
 * (`supabaseClient`) can all share the exact same safety rules:
 * - Only paths inside the expected bucket are ever considered (external URLs, other buckets,
 *   local `/template/...` assets, `data:`/`blob:` URLs, and path traversals are ignored).
 * - Old files are removed ONLY after the database update/delete has succeeded.
 * - Shared / protected assets (e.g. `signatures/`, `qr/`, `expired.png` in `templates`) and
 *   paths still referenced by another row in the database are never deleted.
 * - If a reference check query fails, cleanup fails safe (deletes nothing) rather than risking
 *   a broken link.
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

const REFERENCE_PAGE_SIZE = 1000;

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

/**
 * Minimal structural Supabase client interface needed by the safe-cleanup helpers.
 * Satisfied by `supabaseClient`, `createSessionServerClient()`, and `getSupabaseAdmin()`.
 */
export interface StorageCleanupClient {
  from: (table: string) => {
    select: (columns: string) => {
      range: (
        from: number,
        to: number,
      ) => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>;
    };
  };
  storage: {
    from: (bucket: string) => {
      remove: (paths: string[]) => Promise<{ error: { message: string } | null }>;
    };
  };
}

export interface SafeCleanupResult {
  removed: string[];
  skipped: string[];
  error: string | null;
}

async function fetchAllRows<T>(
  client: StorageCleanupClient,
  table: string,
  columns: string,
): Promise<{ rows: T[]; error: string | null }> {
  const rows: T[] = [];
  let from = 0;

  while (true) {
    const { data, error } = await client
      .from(table)
      .select(columns)
      .range(from, from + REFERENCE_PAGE_SIZE - 1);
    if (error) {
      return { rows: [], error: error.message };
    }
    const batch = (data ?? []) as T[];
    rows.push(...batch);
    if (batch.length < REFERENCE_PAGE_SIZE) break;
    from += REFERENCE_PAGE_SIZE;
  }

  return { rows, error: null };
}

async function removeUnreferencedPaths(
  client: StorageCleanupClient,
  bucket: StorageBucket,
  candidatePaths: readonly string[],
  loadReferencedPaths: () => Promise<{ referenced: Set<string>; error: string | null }>,
  options?: { isProtected?: (path: string) => boolean },
): Promise<SafeCleanupResult> {
  const uniqueCandidates = [...new Set(candidatePaths.filter(Boolean))];
  if (uniqueCandidates.length === 0) {
    return { removed: [], skipped: [], error: null };
  }

  const protectedPaths = new Set<string>();
  const eligible: string[] = [];
  for (const path of uniqueCandidates) {
    if (options?.isProtected?.(path)) {
      protectedPaths.add(path);
    } else {
      eligible.push(path);
    }
  }

  if (eligible.length === 0) {
    return { removed: [], skipped: [...protectedPaths], error: null };
  }

  const { referenced, error: lookupError } = await loadReferencedPaths();
  if (lookupError) {
    // Fail safe: never delete files when we could not verify whether another row still uses them.
    return { removed: [], skipped: uniqueCandidates, error: lookupError };
  }

  const toRemove: string[] = [];
  const skipped = [...protectedPaths];
  for (const path of eligible) {
    if (referenced.has(path)) {
      skipped.push(path);
    } else {
      toRemove.push(path);
    }
  }

  if (toRemove.length === 0) {
    return { removed: [], skipped, error: null };
  }

  const { error: removeError } = await client.storage.from(bucket).remove(toRemove);
  if (removeError) {
    return { removed: [], skipped: uniqueCandidates, error: removeError.message };
  }

  return { removed: toRemove, skipped, error: null };
}

/**
 * Safely deletes replaced/removed files from the `templates` bucket.
 * Must be called AFTER the database update/delete succeeds: skips protected assets
 * (`signatures/`, `qr/`, `expired.png`) and any path still referenced by another template row.
 */
export async function cleanupUnusedTemplateFiles(
  client: StorageCleanupClient,
  candidatePaths: readonly string[],
): Promise<SafeCleanupResult> {
  return removeUnreferencedPaths(
    client,
    "templates",
    candidatePaths,
    async () => {
      const { rows, error } = await fetchAllRows<TemplateStorageRow>(
        client,
        "templates",
        TEMPLATE_STORAGE_COLUMNS,
      );
      if (error) return { referenced: new Set(), error };
      const referenced = new Set<string>();
      for (const row of rows) {
        for (const path of collectTemplateStoragePaths(row)) {
          referenced.add(path);
        }
      }
      return { referenced, error: null };
    },
    { isProtected: isProtectedTemplateAssetPath },
  );
}

/**
 * Safely deletes replaced/removed logo or cover files from the `tenants` bucket.
 * Must be called AFTER the database update/delete succeeds.
 */
export async function cleanupUnusedTenantFiles(
  client: StorageCleanupClient,
  candidatePaths: readonly string[],
): Promise<SafeCleanupResult> {
  return removeUnreferencedPaths(client, "tenants", candidatePaths, async () => {
    const { rows, error } = await fetchAllRows<{
      logo_url?: string | null;
      cover_url?: string | null;
    }>(client, "tenants", "logo_url, cover_url");
    if (error) return { referenced: new Set(), error };
    const referenced = new Set<string>();
    for (const row of rows) {
      for (const path of bucketStoragePathsOf("tenants", [row.logo_url, row.cover_url])) {
        referenced.add(path);
      }
    }
    return { referenced, error: null };
  });
}

/**
 * Safely deletes a replaced/removed avatar file from the `profile` bucket.
 * Intended for server-side routes using `getSupabaseAdmin()` AFTER the profile update succeeds.
 */
export async function cleanupUnusedProfileFiles(
  client: StorageCleanupClient,
  candidatePaths: readonly string[],
): Promise<SafeCleanupResult> {
  return removeUnreferencedPaths(client, "profile", candidatePaths, async () => {
    const { rows, error } = await fetchAllRows<{ avatar_url?: string | null }>(
      client,
      "profiles",
      "avatar_url",
    );
    if (error) return { referenced: new Set(), error };
    const referenced = new Set<string>();
    for (const row of rows) {
      const path = bucketStoragePathOf("profile", row.avatar_url);
      if (path) referenced.add(path);
    }
    return { referenced, error: null };
  });
}
