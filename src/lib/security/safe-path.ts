import path from "path";

const SAFE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,150}$/;
// Optional dot-free folders, then a file name ("x.png", "folder/x.png").
const SAFE_STORAGE_PATH = /^([A-Za-z0-9_-]+\/)*[A-Za-z0-9][A-Za-z0-9._-]{0,150}$/;

export const IMAGE_EXT = /\.(png|jpe?g|webp)$/i;

/** Single file name: no directories, no "..". */
export function safeFileName(name: unknown): string | null {
  return typeof name === "string" && SAFE_NAME.test(name) && !name.includes("..") ? name : null;
}

/** Resolve fileName inside baseDir, or return null if it would escape. */
export function safeJoin(baseDir: string, fileName: unknown): string | null {
  const n = safeFileName(fileName);
  if (!n) return null;
  const root = path.resolve(baseDir);
  const full = path.resolve(root, n);
  return full.startsWith(root + path.sep) ? full : null;
}

/** Storage object path like "folder/file.png" (no leading slash, no ".."). */
export function safeStoragePath(p: unknown): string | null {
  return typeof p === "string" && SAFE_STORAGE_PATH.test(p) && !p.includes("..") ? p : null;
}
