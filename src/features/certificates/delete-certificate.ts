import { replacedStoragePaths, storagePathsOf } from "./storage-paths";

export type DeleteCertificateResult =
  | { ok: true; status: "deleted"; deletedPaths: string[] }
  | { ok: false; status: "storage_failed"; failedPaths: string[]; error: string }
  | { ok: false; status: "partial"; deletedPaths: string[]; error: string }
  | { ok: false; status: "db_failed"; error: string };

export interface DeleteCertificateDeps {
  removeFiles: (paths: string[]) => Promise<{ error: string | null }>;
  deleteRow: () => Promise<{ error: string | null }>;
}

/**
 * Deletes a certificate safely: removes its Storage objects first and only deletes the database row
 * if Storage cleanup succeeds. Never reports `{ ok: true }` when either step fails.
 */
export async function deleteCertificateSafely(
  deps: DeleteCertificateDeps,
  fileUrls: readonly (string | null | undefined)[],
): Promise<DeleteCertificateResult> {
  const paths = storagePathsOf(fileUrls);

  if (paths.length > 0) {
    const removal = await deps.removeFiles(paths);
    if (removal.error) {
      return {
        ok: false,
        status: "storage_failed",
        failedPaths: paths,
        error: removal.error,
      };
    }
  }

  const deletion = await deps.deleteRow();
  if (deletion.error) {
    if (paths.length > 0) {
      return {
        ok: false,
        status: "partial",
        deletedPaths: paths,
        error: deletion.error,
      };
    }
    return {
      ok: false,
      status: "db_failed",
      error: deletion.error,
    };
  }

  return { ok: true, status: "deleted", deletedPaths: paths };
}

export type ReplacedFilesCleanupResult =
  | { ok: true; removedPaths: string[]; failedPaths: [] }
  | { ok: false; removedPaths: []; failedPaths: string[]; error: string };

/**
 * Removes old Storage files that were replaced when a certificate's file URLs changed.
 * Should be called only after the updated database row has been persisted.
 */
export async function cleanupReplacedFiles(
  removeFiles: (paths: string[]) => Promise<{ error: string | null }>,
  previousUrls: readonly (string | null | undefined)[],
  nextUrls: readonly (string | null | undefined)[],
): Promise<ReplacedFilesCleanupResult> {
  const replaced = replacedStoragePaths(previousUrls, nextUrls);
  if (replaced.length === 0) {
    return { ok: true, removedPaths: [], failedPaths: [] };
  }

  const removal = await removeFiles(replaced);
  if (removal.error) {
    return {
      ok: false,
      removedPaths: [],
      failedPaths: replaced,
      error: removal.error,
    };
  }

  return { ok: true, removedPaths: replaced, failedPaths: [] };
}
