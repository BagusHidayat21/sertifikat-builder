import { supabaseClient } from "@/lib/supabase/client";
import {
  bucketStoragePathsOf,
  cleanupUnusedTemplateFiles,
  collectTemplateLayoutValues,
  replacedBucketStoragePaths,
} from "@/lib/supabase/storage-cleanup";
import type { Template } from "./types";
import type { TemplateLayoutConfig } from "@/types/template-layout";

// ─── Image upload helpers ────────────────────────────────────────────────────

export async function uploadTemplateImage(file: File): Promise<string> {
  const timestamp = Date.now();
  const randomStr = Math.random().toString(36).substring(2, 8);
  const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
  const fileName = `template_${timestamp}_${randomStr}.${ext}`;

  const { error: uploadError } = await supabaseClient.storage
    .from("templates")
    .upload(fileName, file, { cacheControl: "3600", upsert: false });
  if (uploadError) throw new Error(`Failed to upload image: ${uploadError.message}`);

  const { data: urlData } = supabaseClient.storage.from("templates").getPublicUrl(fileName);
  return urlData.publicUrl;
}

export async function uploadOriginalImage(
  file: File,
  fileName: string,
): Promise<{ originalUrl: string; thumbnailUrl: string }> {
  const { error: uploadError } = await supabaseClient.storage
    .from("templates")
    .upload(fileName, file, { cacheControl: "3600", upsert: true });
  if (uploadError) throw new Error(`Failed to upload image: ${uploadError.message}`);

  const { data: urlData } = supabaseClient.storage.from("templates").getPublicUrl(fileName);
  return { originalUrl: urlData.publicUrl, thumbnailUrl: urlData.publicUrl };
}

// ─── URL helpers ──────────────────────────────────────────────────────────────

/**
 * True for a public-object URL on our Supabase: the configured NEXT_PUBLIC_SUPABASE_URL (self-hosted
 * or cloud) or any *.supabase.co project. The canvas needs CORS headers that a self-hosted storage
 * gateway often does not send, so such URLs are served through /api/template-image instead.
 */
function isOwnPublicStorageUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    if (!url.pathname.includes("/storage/v1/object/public/")) return false;
    const own = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (own && url.origin === new URL(own).origin) return true;
    return url.hostname.endsWith(".supabase.co");
  } catch {
    return false;
  }
}

export function getTemplateImageUrl(template: Partial<Template>): string | null {
  if (template.image_path) {
    // Route through server proxy to handle private buckets
    return `/api/template-image?path=${encodeURIComponent(template.image_path)}&bucket=templates`;
  }
  const rawUrl = template.certificate_image_url ?? null;
  if (!rawUrl) return null;

  return proxiedStorageUrl(rawUrl);
}

/** Maps a public storage URL of our Supabase to the same-origin proxy; any other URL is returned unchanged. */
function proxiedStorageUrl(rawUrl: string): string {
  if (isOwnPublicStorageUrl(rawUrl)) {
    try {
      const url = new URL(rawUrl);
      // pathname: /storage/v1/object/public/<bucket>/<path>
      const parts = url.pathname.split("/storage/v1/object/public/")[1]?.split("/");
      if (parts && parts.length >= 2) {
        const bucket = parts[0];
        const filePath = parts.slice(1).join("/");
        return `/api/template-image?path=${encodeURIComponent(filePath)}&bucket=${encodeURIComponent(bucket)}`;
      }
    } catch {
      // fall through to returning raw URL
    }
  }
  return rawUrl;
}

/** Back (score) image of a dual template, routed like the front image so the canvas can read it. */
export function getTemplateScoreImageUrl(template: Partial<Template>): string | null {
  const raw = template.score_image_url ?? null;
  if (!raw) return null;
  return proxiedStorageUrl(raw);
}

export function getTemplateImageUrlStatic(template: Partial<Template>): string | null {
  return getTemplateImageUrl(template);
}

export function getTemplatePreviewUrl(template: Partial<Template>): string | null {
  if (template.preview_image_path) {
    return `/api/template-image?path=${encodeURIComponent(template.preview_image_path)}&bucket=templates`;
  }
  return getTemplateImageUrl(template);
}

// ─── Layout management ────────────────────────────────────────────────────────

export async function saveTemplateLayout(
  templateId: string,
  layoutConfig: TemplateLayoutConfig,
  userId?: string,
): Promise<void> {
  const { data: existing } = await supabaseClient
    .from("templates")
    .select("layout_config")
    .eq("id", templateId)
    .maybeSingle();

  const updatePayload: Record<string, unknown> = {
    layout_config: layoutConfig,
    is_layout_configured: true,
    // A saved layout is what makes a template usable for issuing (DB comment on templates).
    status: "ready",
    layout_config_updated_at: new Date().toISOString(),
  };
  if (userId) updatePayload.layout_config_updated_by = userId;

  const { error } = await supabaseClient
    .from("templates")
    .update(updatePayload)
    .eq("id", templateId);
  if (error) throw new Error(`Failed to save layout: ${error.message}`);

  const replaced = replacedBucketStoragePaths(
    "templates",
    collectTemplateLayoutValues(existing?.layout_config),
    collectTemplateLayoutValues(layoutConfig),
  );
  if (replaced.length > 0) {
    const cleanup = await cleanupUnusedTemplateFiles(supabaseClient, replaced);
    if (cleanup.error) {
      console.error("[templates] old layout asset cleanup failed:", cleanup.error);
    }
  }
}

export async function clearTemplateLayout(templateId: string): Promise<void> {
  const { data: existing } = await supabaseClient
    .from("templates")
    .select("layout_config")
    .eq("id", templateId)
    .maybeSingle();

  const { error } = await supabaseClient
    .from("templates")
    .update({ layout_config: null, is_layout_configured: false })
    .eq("id", templateId);
  if (error) throw new Error(`Failed to clear layout: ${error.message}`);

  const removedPaths = bucketStoragePathsOf(
    "templates",
    collectTemplateLayoutValues(existing?.layout_config),
  );
  if (removedPaths.length > 0) {
    const cleanup = await cleanupUnusedTemplateFiles(supabaseClient, removedPaths);
    if (cleanup.error) {
      console.error("[templates] cleared layout asset cleanup failed:", cleanup.error);
    }
  }
}
