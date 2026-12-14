import "server-only";

import { access } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { safeJoin, safeStoragePath } from "@/lib/security/safe-path";

const MAX_BYTES = 15 * 1024 * 1024;
const TEMPLATES_BUCKET = "templates";
const TEMPLATE_DIR = path.join(process.cwd(), "public", "template");

export interface ThumbnailStorageClient {
  storage: {
    from: (bucket: string) => {
      upload: (
        filePath: string,
        body: Buffer,
        options: { contentType: string; upsert: boolean; cacheControl: string },
      ) => Promise<{ error: { message: string } | null }>;
      getPublicUrl: (filePath: string) => { data: { publicUrl: string } };
    };
  };
}

/** Only the configured Supabase origin may be fetched; prevents SSRF on DB-stored URLs. */
function isAllowedRemoteImage(imageUrl: string): boolean {
  try {
    const supabaseOrigin = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").origin;
    const parsed = new URL(imageUrl);
    return (
      (parsed.protocol === "https:" || parsed.protocol === "http:") &&
      parsed.origin === supabaseOrigin
    );
  } catch {
    return false;
  }
}

async function renderAndUploadThumbnail(
  storageClient: ThumbnailStorageClient,
  input: string | Buffer,
  templateId: string,
  type: "main" | "certificate" | "preview",
): Promise<string | null> {
  const safePath = safeStoragePath(`thumbnails/${templateId}_${type}_thumb_320x240.webp`);
  if (!safePath) return null;

  const thumbnailBuffer = await sharp(input)
    .resize(320, 240, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer();

  const { error } = await storageClient.storage
    .from(TEMPLATES_BUCKET)
    .upload(safePath, thumbnailBuffer, {
      contentType: "image/webp",
      upsert: true,
      cacheControl: "31536000",
    });
  if (error) {
    console.error(`[thumbnails] storage upload failed for ${safePath}:`, error.message);
    return null;
  }

  const { data } = storageClient.storage.from(TEMPLATES_BUCKET).getPublicUrl(safePath);
  return data.publicUrl || null;
}

/**
 * Generates a 320x240 WebP thumbnail for a template image and uploads it to Supabase Storage
 * (`templates/thumbnails/...`) so thumbnails persist across deploys instead of living on local disk.
 */
export async function generateAndStoreTemplateThumbnail(
  storageClient: ThumbnailStorageClient,
  imageUrl: string,
  templateId: string,
  type: "main" | "certificate" | "preview",
): Promise<string | null> {
  try {
    // Legacy local files under public/template/
    if (imageUrl.startsWith("/template/")) {
      const localPath = safeJoin(TEMPLATE_DIR, imageUrl.slice("/template/".length));
      if (!localPath) return null;
      try {
        await access(localPath);
      } catch {
        console.warn(`[thumbnails] local file not found: ${localPath}`);
        return null;
      }
      return await renderAndUploadThumbnail(storageClient, localPath, templateId, type);
    }

    // Bare relative path inside the templates bucket (e.g. "abc_tpl.png")
    const resolvedUrl = /^https?:\/\//i.test(imageUrl)
      ? imageUrl
      : process.env.NEXT_PUBLIC_SUPABASE_URL
        ? `${process.env.NEXT_PUBLIC_SUPABASE_URL.replace(/\/$/, "")}/storage/v1/object/public/${TEMPLATES_BUCKET}/${imageUrl.replace(/^\/+/, "")}`
        : null;

    if (!resolvedUrl || !isAllowedRemoteImage(resolvedUrl)) {
      console.warn(`[thumbnails] refusing to fetch image from disallowed origin`);
      return null;
    }

    const response = await fetch(resolvedUrl, {
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      console.warn(`[thumbnails] failed to fetch source image (${response.status})`);
      return null;
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length === 0 || buffer.length > MAX_BYTES) return null;
    return await renderAndUploadThumbnail(storageClient, buffer, templateId, type);
  } catch (error) {
    console.error(`[thumbnails] generation failed for template ${templateId}:`, error);
    return null;
  }
}
