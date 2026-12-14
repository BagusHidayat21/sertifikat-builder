import {
  bucketStoragePathOf,
  bucketStoragePathsOf,
  replacedBucketStoragePaths,
} from "@/lib/supabase/storage-cleanup";

/**
 * Extracts a single object path inside the `certificates` bucket from a stored URL or relative
 * path. Strictly ignores other buckets (`templates`, `tenants`, `profile`), arbitrary external
 * URLs, protocol-relative URLs, `data:`/`blob:` URLs, non-bucket root-relative paths, and path
 * traversal.
 */
export function storagePathOf(raw: unknown): string | null {
  return bucketStoragePathOf("certificates", raw);
}

/**
 * Deduplicated object paths inside the `certificates` bucket from the URLs/paths stored on a
 * certificate.
 */
export function storagePathsOf(urls: readonly (string | null | undefined)[]): string[] {
  return bucketStoragePathsOf("certificates", urls);
}

/**
 * Returns object paths that were referenced by `previousUrls` and are no longer referenced by
 * `nextUrls`, so replaced files can be removed without deleting anything still in use.
 */
export function replacedStoragePaths(
  previousUrls: readonly (string | null | undefined)[],
  nextUrls: readonly (string | null | undefined)[],
): string[] {
  return replacedBucketStoragePaths("certificates", previousUrls, nextUrls);
}
