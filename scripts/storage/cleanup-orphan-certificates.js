/**
 * Memeriksa dan (opsional) menghapus file yatim (orphan) di bucket Supabase Storage `certificates`
 * yang tidak lagi direferensikan oleh baris mana pun di tabel `public.certificates`.
 *
 * Mode default adalah dry-run (hanya laporan, tidak menghapus apa pun).
 *
 * Usage:
 *   node scripts/storage/cleanup-orphan-certificates.js            # dry-run (default)
 *   node scripts/storage/cleanup-orphan-certificates.js --dry-run  # dry-run eksplisit
 *   node scripts/storage/cleanup-orphan-certificates.js --delete   # hapus file yatim
 */

/* eslint-disable @typescript-eslint/no-require-imports */
const { createClient } = require("@supabase/supabase-js");
require("dotenv").config({ path: ".env.local" });

const BUCKET = "certificates";
const OTHER_BUCKETS = new Set(["templates", "tenants", "profile"]);
const STORAGE_CERTIFICATES_PATH_RE =
  /^\/storage\/v1\/(?:object|render\/image)\/(?:public|sign|authenticated)\/certificates\/(.+)$/;
const ANY_STORAGE_ENDPOINT_PATH_RE = /^\/storage\/v1\/(?:object|render\/image)\//;
const SCHEME_RE = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;

const PAGE_SIZE = 1000;
const REMOVE_BATCH_SIZE = 100;

function normalizeBucketPath(rawPath) {
  let decoded;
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

function storagePathOf(raw) {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith("//")) return null;

  if (SCHEME_RE.test(trimmed)) {
    let parsed;
    try {
      parsed = new URL(trimmed);
    } catch {
      return null;
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    const rawPathnameMatch = /^https?:\/\/[^/?#]+(\/[^?#]*)/i.exec(trimmed);
    if (!rawPathnameMatch) return null;
    const match = STORAGE_CERTIFICATES_PATH_RE.exec(rawPathnameMatch[1]);
    return match ? normalizeBucketPath(match[1]) : null;
  }

  const withoutQuery = trimmed.split(/[?#]/, 1)[0];
  if (!withoutQuery) return null;

  const storageMatch = STORAGE_CERTIFICATES_PATH_RE.exec(withoutQuery);
  if (storageMatch) return normalizeBucketPath(storageMatch[1]);
  if (ANY_STORAGE_ENDPOINT_PATH_RE.test(withoutQuery)) return null;

  if (withoutQuery.startsWith("/")) {
    const prefix = `/${BUCKET}/`;
    if (!withoutQuery.startsWith(prefix)) return null;
    return normalizeBucketPath(withoutQuery.slice(prefix.length));
  }

  const normalized = normalizeBucketPath(withoutQuery);
  if (!normalized) return null;

  const [firstSegment, ...rest] = normalized.split("/");
  if (OTHER_BUCKETS.has(firstSegment)) return null;
  if (firstSegment === BUCKET) return rest.length > 0 ? rest.join("/") : null;

  return normalized;
}

async function listBucketFilesRecursively(supabase, prefix = "") {
  const files = [];
  let offset = 0;

  while (true) {
    const { data, error } = await supabase.storage.from(BUCKET).list(prefix, {
      limit: PAGE_SIZE,
      offset,
      sortBy: { column: "name", order: "asc" },
    });
    if (error) {
      throw new Error(`Gagal membaca daftar objek di "${prefix || "/"}": ${error.message}`);
    }
    if (!data || data.length === 0) break;

    for (const item of data) {
      if (!item.name || item.name === ".emptyFolderPlaceholder") continue;
      const fullPath = prefix ? `${prefix}/${item.name}` : item.name;
      // Folder entries from Supabase Storage have id === null and metadata === null.
      if (item.id === null) {
        const nested = await listBucketFilesRecursively(supabase, fullPath);
        files.push(...nested);
      } else {
        const size = typeof item.metadata?.size === "number" ? item.metadata.size : 0;
        files.push({ path: fullPath, size });
      }
    }

    if (data.length < PAGE_SIZE) break;
    offset += PAGE_SIZE;
  }

  return files;
}

async function fetchReferencedPaths(supabase) {
  const referenced = new Set();
  let totalCertificates = 0;
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from("certificates")
      .select(
        "certificate_image_url, certificate_thumbnail_url, score_image_url, score_thumbnail_url, pdf_url",
      )
      .range(from, from + PAGE_SIZE - 1);

    if (error) {
      throw new Error(`Gagal membaca tabel certificates: ${error.message}`);
    }
    if (!data || data.length === 0) break;

    totalCertificates += data.length;
    for (const row of data) {
      const urls = [
        row.certificate_image_url,
        row.certificate_thumbnail_url,
        row.score_image_url,
        row.score_thumbnail_url,
        row.pdf_url,
      ];
      for (const url of urls) {
        const path = storagePathOf(url);
        if (path) referenced.add(path);
      }
    }

    if (data.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }

  return { referenced, totalCertificates };
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const shouldDelete = args.has("--delete") && !args.has("--dry-run");

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    console.error(
      "Error: NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib ada di .env.local.",
    );
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  console.log(`\nMode: ${shouldDelete ? "DELETE (akan menghapus file yatim)" : "DRY-RUN (laporan saja)"}`);
  console.log(`Bucket: ${BUCKET}\n`);

  const [{ referenced, totalCertificates }, bucketFiles] = await Promise.all([
    fetchReferencedPaths(supabase),
    listBucketFilesRecursively(supabase),
  ]);

  const orphans = bucketFiles.filter((file) => !referenced.has(file.path));
  const orphanBytes = orphans.reduce((sum, file) => sum + file.size, 0);

  console.log("Ringkasan:");
  console.log(`  Sertifikat di DB     : ${totalCertificates}`);
  console.log(`  Path direferensikan  : ${referenced.size}`);
  console.log(`  Total file di bucket : ${bucketFiles.length}`);
  console.log(`  File yatim (orphan)  : ${orphans.length} (${formatBytes(orphanBytes)})\n`);

  if (orphans.length === 0) {
    console.log("Bersih: tidak ada file yatim ditemukan.");
    return;
  }

  console.log("Daftar file yatim:");
  for (const file of orphans) {
    console.log(`  - ${file.path} (${formatBytes(file.size)})`);
  }
  console.log("");

  if (!shouldDelete) {
    console.log("Dry-run selesai. Jalankan ulang dengan flag --delete untuk menghapus file di atas.");
    return;
  }

  let deletedCount = 0;
  const failedPaths = [];

  for (let i = 0; i < orphans.length; i += REMOVE_BATCH_SIZE) {
    const batch = orphans.slice(i, i + REMOVE_BATCH_SIZE).map((f) => f.path);
    const { error } = await supabase.storage.from(BUCKET).remove(batch);
    if (error) {
      console.error(`Gagal menghapus batch ${i + 1}-${i + batch.length}: ${error.message}`);
      failedPaths.push(...batch);
    } else {
      deletedCount += batch.length;
    }
  }

  console.log(`Selesai: ${deletedCount} file dihapus, ${failedPaths.length} gagal.`);
  if (failedPaths.length > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Script gagal:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
