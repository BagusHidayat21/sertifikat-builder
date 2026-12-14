/**
 * Memeriksa dan (opsional) menghapus file yatim (orphan) di seluruh bucket Supabase Storage
 * (`certificates`, `templates`, `profile`, `tenants`) yang tidak lagi direferensikan oleh
 * tabel database mana pun (termasuk JSONB `templates.layout_config`, `certificates.text_layers`,
 * dan `certificate_render_data.data`).
 *
 * Aset bersama/sistem di bucket `templates` (`signatures/`, `qr/`, `expired.png`) dilewati
 * secara default demi keamanan; gunakan `--include-signatures` bila memang ingin menyertakan
 * folder `signatures/`.
 *
 * Mode default adalah dry-run (hanya laporan, tidak menghapus apa pun).
 *
 * Usage:
 *   node scripts/storage/cleanup-orphan-storage.js                         # dry-run semua bucket
 *   node scripts/storage/cleanup-orphan-storage.js --bucket=profile,templates
 *   node scripts/storage/cleanup-orphan-storage.js --delete                # hapus file yatim aman
 *   node scripts/storage/cleanup-orphan-storage.js --delete --include-signatures
 */

/* eslint-disable @typescript-eslint/no-require-imports */
const { createClient } = require("@supabase/supabase-js");
require("dotenv").config({ path: ".env.local" });

const ALL_BUCKETS = ["certificates", "templates", "profile", "tenants"];
const PROTECTED_TEMPLATE_PREFIXES = ["qr/"];
const PROTECTED_TEMPLATE_FILES = new Set(["expired.png"]);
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

function bucketStoragePathOf(bucket, raw) {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith("//")) return null;

  const bucketEndpointRe = new RegExp(
    `^/storage/v1/(?:object|render/image)/(?:public|sign|authenticated)/${bucket}/(.+)$`,
  );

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
    const match = bucketEndpointRe.exec(rawPathnameMatch[1]);
    return match ? normalizeBucketPath(match[1]) : null;
  }

  const withoutQuery = trimmed.split(/[?#]/, 1)[0];
  if (!withoutQuery) return null;

  const storageMatch = bucketEndpointRe.exec(withoutQuery);
  if (storageMatch) return normalizeBucketPath(storageMatch[1]);
  if (ANY_STORAGE_ENDPOINT_PATH_RE.test(withoutQuery)) return null;

  if (withoutQuery.startsWith("/")) {
    const prefix = `/${bucket}/`;
    if (!withoutQuery.startsWith(prefix)) return null;
    return normalizeBucketPath(withoutQuery.slice(prefix.length));
  }

  const normalized = normalizeBucketPath(withoutQuery);
  if (!normalized) return null;

  const [firstSegment, ...rest] = normalized.split("/");
  if (firstSegment === bucket) return rest.length > 0 ? rest.join("/") : null;
  if (ALL_BUCKETS.includes(firstSegment)) return null;

  return normalized;
}

function extractStorageRefsFromJson(value, refsByBucket) {
  if (!value) return;
  const text = typeof value === "string" ? value : JSON.stringify(value);
  if (!text) return;
  const re = /\/storage\/v1\/(?:object|render\/image)\/(?:public|sign|authenticated)\/(certificates|templates|profile|tenants)\/([^"'\s}\]]+)/g;
  let match;
  while ((match = re.exec(text)) !== null) {
    const bucket = match[1];
    const normalized = normalizeBucketPath(match[2].split(/[?#]/, 1)[0]);
    if (normalized) refsByBucket[bucket].add(normalized);
  }
}

async function fetchAllRows(supabase, table, columns) {
  const rows = [];
  let from = 0;
  while (true) {
    const { data, error } = await supabase
      .from(table)
      .select(columns)
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(`Gagal membaca tabel ${table}: ${error.message}`);
    if (!data || data.length === 0) break;
    rows.push(...data);
    if (data.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }
  return rows;
}

async function listBucketFilesRecursively(supabase, bucket, prefix = "") {
  const files = [];
  let offset = 0;

  while (true) {
    const { data, error } = await supabase.storage.from(bucket).list(prefix, {
      limit: PAGE_SIZE,
      offset,
      sortBy: { column: "name", order: "asc" },
    });
    if (error) {
      throw new Error(`Gagal membaca daftar objek di ${bucket}/${prefix}: ${error.message}`);
    }
    if (!data || data.length === 0) break;

    for (const item of data) {
      if (!item.name || item.name === ".emptyFolderPlaceholder") continue;
      const fullPath = prefix ? `${prefix}/${item.name}` : item.name;
      if (item.id === null) {
        const nested = await listBucketFilesRecursively(supabase, bucket, fullPath);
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

async function collectAllReferencedPaths(supabase) {
  const refsByBucket = {
    certificates: new Set(),
    templates: new Set(),
    profile: new Set(),
    tenants: new Set(),
  };

  const addRef = (bucket, raw) => {
    const p = bucketStoragePathOf(bucket, raw);
    if (p) refsByBucket[bucket].add(p);
  };

  const [certificates, renderData, templates, profiles, tenants] = await Promise.all([
    fetchAllRows(
      supabase,
      "certificates",
      "certificate_image_url, certificate_thumbnail_url, score_image_url, score_thumbnail_url, pdf_url, text_layers",
    ),
    fetchAllRows(supabase, "certificate_render_data", "data"),
    fetchAllRows(
      supabase,
      "templates",
      "image_path, preview_image_path, thumbnail_path, preview_thumbnail_path, certificate_thumbnail_path, certificate_image_url, score_image_url, layout_config",
    ),
    fetchAllRows(supabase, "profiles", "avatar_url"),
    fetchAllRows(supabase, "tenants", "logo_url, cover_url"),
  ]);

  for (const row of certificates) {
    addRef("certificates", row.certificate_image_url);
    addRef("certificates", row.certificate_thumbnail_url);
    addRef("certificates", row.score_image_url);
    addRef("certificates", row.score_thumbnail_url);
    addRef("certificates", row.pdf_url);
    extractStorageRefsFromJson(row.text_layers, refsByBucket);
  }

  for (const row of renderData) {
    extractStorageRefsFromJson(row.data, refsByBucket);
  }

  for (const row of templates) {
    addRef("templates", row.image_path);
    addRef("templates", row.preview_image_path);
    addRef("templates", row.thumbnail_path);
    addRef("templates", row.preview_thumbnail_path);
    addRef("templates", row.certificate_thumbnail_path);
    addRef("templates", row.certificate_image_url);
    addRef("templates", row.score_image_url);

    const layout = row.layout_config;
    if (layout && typeof layout === "object") {
      for (const side of [layout.certificate, layout.score]) {
        for (const layer of side?.photoLayers ?? []) {
          addRef("templates", layer?.src);
          addRef("templates", layer?.storagePath);
        }
      }
      addRef("templates", layout.pdfBackground?.certificate?.url);
      addRef("templates", layout.pdfBackground?.score?.url);
      extractStorageRefsFromJson(layout, refsByBucket);
    }
  }

  for (const row of profiles) {
    addRef("profile", row.avatar_url);
  }

  for (const row of tenants) {
    addRef("tenants", row.logo_url);
    addRef("tenants", row.cover_url);
  }

  return refsByBucket;
}

function isProtectedPath(bucket, filePath, includeSignatures) {
  if (bucket !== "templates") return false;
  if (PROTECTED_TEMPLATE_FILES.has(filePath)) return true;
  if (PROTECTED_TEMPLATE_PREFIXES.some((prefix) => filePath.startsWith(prefix))) return true;
  if (!includeSignatures && filePath.startsWith("signatures/")) return true;
  return false;
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function parseBucketsArg(argv) {
  const bucketArg = argv.find((a) => a.startsWith("--bucket="));
  if (!bucketArg) return ALL_BUCKETS;
  const requested = bucketArg
    .slice("--bucket=".length)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const invalid = requested.filter((b) => !ALL_BUCKETS.includes(b));
  if (invalid.length > 0) {
    throw new Error(`Bucket tidak dikenal: ${invalid.join(", ")}. Pilihan: ${ALL_BUCKETS.join(", ")}`);
  }
  return requested.length > 0 ? requested : ALL_BUCKETS;
}

async function main() {
  const argv = process.argv.slice(2);
  const args = new Set(argv);
  const shouldDelete = args.has("--delete") && !args.has("--dry-run");
  const includeSignatures = args.has("--include-signatures");
  const targetBuckets = parseBucketsArg(argv);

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

  console.log(
    `\nMode: ${shouldDelete ? "DELETE (akan menghapus file yatim aman)" : "DRY-RUN (laporan saja)"}`,
  );
  console.log(`Bucket target: ${targetBuckets.join(", ")}`);
  console.log(`Folder signatures/: ${includeSignatures ? "DISERTAKAN" : "dilindungi (dilewati)"}\n`);

  const refsByBucket = await collectAllReferencedPaths(supabase);

  let totalSafeOrphans = 0;
  let totalSafeBytes = 0;
  let totalDeleted = 0;
  const failed = [];

  for (const bucket of targetBuckets) {
    const files = await listBucketFilesRecursively(supabase, bucket);
    const referenced = refsByBucket[bucket];
    const unreferenced = files.filter((f) => !referenced.has(f.path));
    const safeOrphans = [];
    const protectedSkipped = [];

    for (const file of unreferenced) {
      if (isProtectedPath(bucket, file.path, includeSignatures)) {
        protectedSkipped.push(file);
      } else {
        safeOrphans.push(file);
      }
    }

    const safeBytes = safeOrphans.reduce((sum, f) => sum + f.size, 0);
    totalSafeOrphans += safeOrphans.length;
    totalSafeBytes += safeBytes;

    console.log(`[${bucket}] total=${files.length}, dipakai=${files.length - unreferenced.length}, orphan_aman=${safeOrphans.length} (${formatBytes(safeBytes)}), dilindungi=${protectedSkipped.length}`);

    for (const file of safeOrphans) {
      console.log(`  - [HAPUS] ${bucket}/${file.path} (${formatBytes(file.size)})`);
    }
    for (const file of protectedSkipped) {
      console.log(`  - [SKIP-DILINDUNGI] ${bucket}/${file.path} (${formatBytes(file.size)})`);
    }

    if (shouldDelete && safeOrphans.length > 0) {
      for (let i = 0; i < safeOrphans.length; i += REMOVE_BATCH_SIZE) {
        const batch = safeOrphans.slice(i, i + REMOVE_BATCH_SIZE).map((f) => f.path);
        const { error } = await supabase.storage.from(bucket).remove(batch);
        if (error) {
          console.error(`  Gagal menghapus batch di ${bucket}: ${error.message}`);
          for (const p of batch) failed.push(`${bucket}/${p}`);
        } else {
          totalDeleted += batch.length;
        }
      }
    }
  }

  console.log("");
  if (totalSafeOrphans === 0) {
    console.log("Bersih: tidak ada file yatim aman untuk dihapus.");
    return;
  }

  if (!shouldDelete) {
    console.log(
      `Dry-run selesai: ${totalSafeOrphans} file yatim aman (${formatBytes(totalSafeBytes)}). Jalankan ulang dengan --delete untuk menghapus.`,
    );
    return;
  }

  console.log(`Selesai: ${totalDeleted} file dihapus, ${failed.length} gagal.`);
  if (failed.length > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Script gagal:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
