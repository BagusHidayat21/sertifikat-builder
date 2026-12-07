const CERTIFICATES_BUCKET = "certificates";
const OTHER_BUCKETS = new Set(["templates", "tenants", "profile"]);

/**
 * Matches Supabase Storage pathnames targeting the `certificates` bucket across public, signed,
 * authenticated, and image-render endpoints.
 */
const STORAGE_CERTIFICATES_PATH_RE =
  /^\/storage\/v1\/(?:object|render\/image)\/(?:public|sign|authenticated)\/certificates\/(.+)$/;

/** Matches any Supabase Storage endpoint pathname regardless of bucket. */
const ANY_STORAGE_ENDPOINT_PATH_RE = /^\/storage\/v1\/(?:object|render\/image)\//;

/** Matches any URI scheme (http:, https:, data:, blob:, javascript:, etc.). */
const SCHEME_RE = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;

/** Validates and normalizes an object path inside the `certificates` bucket. */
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

/**
 * Extracts a single object path inside the `certificates` bucket from a stored URL or relative
 * path. Supports:
 * - Supabase Storage URLs (public, sign, authenticated, render/image) for `certificates`
 * - Relative bucket paths (`abc_cert.png`, `preview/abc_score.webp`)
 * - Bucket-prefixed paths (`certificates/abc_cert.png`, `/certificates/abc_cert.png`)
 *
 * Strictly ignores other buckets (`templates`, `tenants`, `profile`), arbitrary external URLs,
 * protocol-relative URLs, `data:`/`blob:` URLs, non-bucket root-relative paths (e.g. `/generate/...`),
 * and path traversal.
 */
export function storagePathOf(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith("//")) return null;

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
    const match = STORAGE_CERTIFICATES_PATH_RE.exec(rawPathnameMatch[1]);
    return match ? normalizeBucketPath(match[1]) : null;
  }

  // Strip query string and fragment before inspecting relative/root-relative paths.
  const withoutQuery = trimmed.split(/[?#]/, 1)[0];
  if (!withoutQuery) return null;

  const storageMatch = STORAGE_CERTIFICATES_PATH_RE.exec(withoutQuery);
  if (storageMatch) {
    return normalizeBucketPath(storageMatch[1]);
  }
  if (ANY_STORAGE_ENDPOINT_PATH_RE.test(withoutQuery)) {
    return null;
  }

  // Root-relative paths are only accepted if explicitly prefixed with `/certificates/`.
  if (withoutQuery.startsWith("/")) {
    const prefix = `/${CERTIFICATES_BUCKET}/`;
    if (!withoutQuery.startsWith(prefix)) return null;
    return normalizeBucketPath(withoutQuery.slice(prefix.length));
  }

  const normalized = normalizeBucketPath(withoutQuery);
  if (!normalized) return null;

  const [firstSegment, ...rest] = normalized.split("/");
  if (OTHER_BUCKETS.has(firstSegment)) return null;
  if (firstSegment === CERTIFICATES_BUCKET) {
    return rest.length > 0 ? rest.join("/") : null;
  }

  return normalized;
}

/**
 * Deduplicated object paths inside the `certificates` bucket from the URLs/paths stored on a
 * certificate.
 */
export function storagePathsOf(urls: readonly (string | null | undefined)[]): string[] {
  const paths = new Set<string>();
  for (const url of urls) {
    const path = storagePathOf(url);
    if (path) paths.add(path);
  }
  return [...paths];
}

/**
 * Returns object paths that were referenced by `previousUrls` and are no longer referenced by
 * `nextUrls`, so replaced files can be removed without deleting anything still in use.
 */
export function replacedStoragePaths(
  previousUrls: readonly (string | null | undefined)[],
  nextUrls: readonly (string | null | undefined)[],
): string[] {
  const nextPaths = new Set(storagePathsOf(nextUrls));
  return storagePathsOf(previousUrls).filter((path) => !nextPaths.has(path));
}
