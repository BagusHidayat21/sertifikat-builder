/**
 * Bucket-scoped Supabase Storage safe old-file cleanup helpers.
 * Pure path logic lives in `./storage-paths` and is re-exported here for convenience.
 *
 * Uses the `find_referenced_storage_paths(p_bucket, p_candidates)` Postgres RPC (migration
 * `20261222010323_audit_scaling_rpcs`) when available so only candidate paths are checked across
 * all tenants in SQL instead of streaming every row of `layout_config` JSONB into memory.
 */
import { chunkArray } from "@/lib/utils/chunk";
import {
  bucketStoragePathOf,
  bucketStoragePathsOf,
  collectTemplateLayoutValues,
  collectTemplateStoragePaths,
  isProtectedTemplateAssetPath,
  replacedBucketStoragePaths,
  TEMPLATE_STORAGE_COLUMNS,
  type StorageBucket,
  type TemplateStorageRow,
} from "./storage-paths";

export {
  bucketStoragePathOf,
  bucketStoragePathsOf,
  collectTemplateLayoutValues,
  collectTemplateStoragePaths,
  isProtectedTemplateAssetPath,
  replacedBucketStoragePaths,
  TEMPLATE_STORAGE_COLUMNS,
  type StorageBucket,
  type TemplateStorageRow,
};

const REFERENCE_PAGE_SIZE = 1000;
const STORAGE_REMOVE_CHUNK = 50;

/**
 * Minimal structural Supabase client interface needed by the safe-cleanup helpers.
 * Satisfied by `supabaseClient`, `createSessionServerClient()`, and `getSupabaseAdmin()`.
 */
export interface StorageCleanupClient {
  rpc?: (
    fn: string,
    args: Record<string, unknown>,
  ) => PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }>;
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

function isMissingRpcError(err: { code?: string; message: string }): boolean {
  return err.code === "PGRST202" || /find_referenced_storage_paths/i.test(err.message);
}

async function checkReferencedViaRpc(
  client: StorageCleanupClient,
  bucket: "templates" | "tenants" | "profile",
  candidates: readonly string[],
): Promise<{ referenced: Set<string>; error: string | null } | null> {
  if (typeof client.rpc !== "function") return null;
  const { data, error } = await client.rpc("find_referenced_storage_paths", {
    p_bucket: bucket,
    p_candidates: [...candidates],
  });
  if (error) {
    if (isMissingRpcError(error)) return null;
    return { referenced: new Set(), error: error.message };
  }
  const referenced = new Set<string>();
  if (Array.isArray(data)) {
    for (const item of data) {
      if (typeof item === "string" && item) referenced.add(item);
    }
  }
  return { referenced, error: null };
}

async function removeUnreferencedPaths(
  client: StorageCleanupClient,
  bucket: StorageBucket,
  candidatePaths: readonly string[],
  loadReferencedPaths: (
    eligible: readonly string[],
  ) => Promise<{ referenced: Set<string>; error: string | null }>,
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

  const { referenced, error: lookupError } = await loadReferencedPaths(eligible);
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

  const removed: string[] = [];
  for (const part of chunkArray(toRemove, STORAGE_REMOVE_CHUNK)) {
    const { error: removeError } = await client.storage.from(bucket).remove(part);
    if (removeError) {
      return { removed, skipped: uniqueCandidates, error: removeError.message };
    }
    removed.push(...part);
  }

  return { removed, skipped, error: null };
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
    async (eligible) => {
      const rpcResult = await checkReferencedViaRpc(client, "templates", eligible);
      if (rpcResult) return rpcResult;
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
  return removeUnreferencedPaths(client, "tenants", candidatePaths, async (eligible) => {
    const rpcResult = await checkReferencedViaRpc(client, "tenants", eligible);
    if (rpcResult) return rpcResult;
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
  return removeUnreferencedPaths(client, "profile", candidatePaths, async (eligible) => {
    const rpcResult = await checkReferencedViaRpc(client, "profile", eligible);
    if (rpcResult) return rpcResult;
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
