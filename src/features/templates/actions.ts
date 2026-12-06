"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { organizationForAction } from "@/lib/auth/session";
import { createSessionServerClient } from "@/lib/supabase/server";
import { generateXID, generateXIDFilename } from "@/lib/utils/generate-xid";
import type { TemplateLayoutConfig } from "@/types/template-layout";
import {
  assetExtension,
  buildDuplicateName,
  cloneLayoutConfig,
  collectLayoutAssetUrls,
  extractTemplatesBucketPath,
} from "./duplicate";

/** Files uploaded by the browser into the `templates` bucket: a plain generated name only. */
const storageName = z
  .string()
  .regex(/^[a-z0-9_-]{6,80}\.(png|jpe?g|webp)$/i)
  .nullable();

const detailsSchema = z.object({
  name: z.string().trim().min(1).max(200),
  category: z.string().trim().min(1).max(100),
  orientation: z.enum(["landscape", "portrait"]),
});

const createSchema = detailsSchema.extend({
  front: storageName,
  back: storageName,
});

function publicUrl(name: string): string {
  const base = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "");
  return `${base}/storage/v1/object/public/templates/${name}`;
}

/**
 * Creates a template from pictures the browser already uploaded. One picture: a single-sided
 * template; two: a dual template (certificate + score sheet). Starts as a draft until the layout
 * is saved in the editor. Any member may do this (RLS: templates_insert_tenant_member).
 */
export async function createTemplate(
  slug: string,
  input: unknown,
): Promise<{ ok: boolean; id?: string }> {
  const organization = await organizationForAction(slug);
  const parsed = createSchema.safeParse(input);
  if (!organization || !parsed.success || !parsed.data.front) return { ok: false };
  const { name, category, orientation, front, back } = parsed.data;

  const sb = await createSessionServerClient();
  const { data, error } = await sb
    .from("templates")
    .insert({
      tenant_id: organization.id,
      name,
      category,
      orientation,
      status: "draft",
      ...(back
        ? {
            is_dual_template: true,
            certificate_image_url: publicUrl(front),
            score_image_url: publicUrl(back),
          }
        : { image_path: front }),
    })
    .select("id")
    .single();
  if (error || !data) {
    console.error("[templates] create failed:", error?.message);
    return { ok: false };
  }
  refresh();
  return { ok: true, id: data.id as string };
}

/** Renames a template or changes its category and orientation. */
export async function updateTemplateDetails(
  slug: string,
  id: string,
  input: unknown,
): Promise<{ ok: boolean }> {
  const organization = await organizationForAction(slug);
  const parsedId = z.uuid().safeParse(id);
  const parsed = detailsSchema.safeParse(input);
  if (!organization || !parsedId.success || !parsed.success) return { ok: false };

  const sb = await createSessionServerClient();
  const { error } = await sb
    .from("templates")
    .update(parsed.data)
    .eq("id", parsedId.data)
    .eq("tenant_id", organization.id);
  if (error) console.error("[templates] update failed:", error.message);
  else refresh();
  return { ok: !error };
}

/**
 * Duplicates a template inside the same organization. Clones all referenced `templates`-bucket
 * assets (background images, vector PDFs, and photo layers) to fresh paths so editing or deleting
 * the copy never affects the original, and vice versa.
 */
export async function duplicateTemplate(
  slug: string,
  id: string,
): Promise<{ ok: boolean; id?: string }> {
  const organization = await organizationForAction(slug);
  const parsedId = z.uuid().safeParse(id);
  if (!organization || !parsedId.success) return { ok: false };

  const sb = await createSessionServerClient();
  const { data: source, error: fetchError } = await sb
    .from("templates")
    .select(
      "name, category, orientation, image_path, preview_image_path, thumbnail_path, preview_thumbnail_path, certificate_thumbnail_path, certificate_image_url, score_image_url, is_dual_template, layout_config, is_layout_configured, status",
    )
    .eq("id", parsedId.data)
    .eq("tenant_id", organization.id)
    .maybeSingle();

  if (fetchError || !source) {
    if (fetchError) console.error("[templates] duplicate lookup failed:", fetchError.message);
    return { ok: false };
  }

  const copyGroup = generateXID();
  const copiedPaths: string[] = [];
  const clonedBySourcePath = new Map<string, string>();

  async function cloneAsset(
    raw: string | null,
    options: { required: boolean; prefix?: string },
  ): Promise<{ ok: boolean; value: string | null }> {
    if (!raw) return { ok: true, value: null };
    const ref = extractTemplatesBucketPath(raw);
    if (!ref) {
      // External URL or non-bucket legacy path: keep unchanged without touching storage.
      return { ok: true, value: raw };
    }

    const existingDest = clonedBySourcePath.get(ref.path);
    if (existingDest) {
      return { ok: true, value: ref.isUrl ? publicUrl(existingDest) : existingDest };
    }

    const ext = assetExtension(ref.path);
    const destPath = options.prefix
      ? `${options.prefix}/${generateXIDFilename("photo", ext)}`
      : generateXIDFilename("tpl", ext);

    const { error: copyError } = await sb.storage.from("templates").copy(ref.path, destPath);
    if (copyError) {
      console.error("[templates] asset clone failed:", ref.path, copyError.message);
      if (options.required) return { ok: false, value: null };
      return { ok: true, value: null };
    }

    clonedBySourcePath.set(ref.path, destPath);
    copiedPaths.push(destPath);
    return { ok: true, value: ref.isUrl ? publicUrl(destPath) : destPath };
  }

  async function rollbackCopied(): Promise<void> {
    if (copiedPaths.length === 0) return;
    const { error: cleanupError } = await sb.storage.from("templates").remove(copiedPaths);
    if (cleanupError) {
      console.error("[templates] duplicate rollback cleanup failed:", cleanupError.message);
    }
  }

  const imagePath = await cloneAsset(source.image_path as string | null, { required: true });
  const previewImagePath = await cloneAsset(source.preview_image_path as string | null, {
    required: false,
  });
  const certImageUrl = await cloneAsset(source.certificate_image_url as string | null, {
    required: true,
  });
  const scoreImageUrl = await cloneAsset(source.score_image_url as string | null, {
    required: Boolean(source.is_dual_template),
  });
  const thumbPath = await cloneAsset(source.thumbnail_path as string | null, { required: false });
  const previewThumbPath = await cloneAsset(source.preview_thumbnail_path as string | null, {
    required: false,
  });
  const certThumbPath = await cloneAsset(source.certificate_thumbnail_path as string | null, {
    required: false,
  });

  if (!imagePath.ok || !certImageUrl.ok || !scoreImageUrl.ok) {
    await rollbackCopied();
    return { ok: false };
  }

  const rawLayout = (source.layout_config as TemplateLayoutConfig | null) ?? null;
  const remappedUrls = new Map<string, string>();
  for (const url of collectLayoutAssetUrls(rawLayout)) {
    const isPhotoLayer = url.includes("/photo_layers/");
    const cloned = await cloneAsset(url, {
      required: true,
      prefix: isPhotoLayer ? `photo_layers/${copyGroup}` : undefined,
    });
    if (!cloned.ok) {
      await rollbackCopied();
      return { ok: false };
    }
    if (cloned.value) remappedUrls.set(url, cloned.value);
  }

  const now = new Date().toISOString();
  const clonedLayout = cloneLayoutConfig(rawLayout, (url) => remappedUrls.get(url) ?? url, now);

  const { data: created, error: insertError } = await sb
    .from("templates")
    .insert({
      tenant_id: organization.id,
      name: buildDuplicateName(String(source.name ?? "")),
      category: source.category,
      orientation: source.orientation,
      image_path: imagePath.value,
      preview_image_path: previewImagePath.value,
      thumbnail_path: thumbPath.value,
      preview_thumbnail_path: previewThumbPath.value,
      certificate_thumbnail_path: certThumbPath.value,
      certificate_image_url: certImageUrl.value,
      score_image_url: scoreImageUrl.value,
      is_dual_template: Boolean(source.is_dual_template),
      layout_config: clonedLayout,
      layout_config_updated_at: clonedLayout ? now : null,
      is_layout_configured: Boolean(source.is_layout_configured),
      status: source.status === "ready" ? "ready" : "draft",
    })
    .select("id")
    .single();

  if (insertError || !created) {
    console.error("[templates] duplicate insert failed:", insertError?.message);
    await rollbackCopied();
    return { ok: false };
  }

  refresh();
  return { ok: true, id: created.id as string };
}

/**
 * Deletes a template (owners and managers). Certificates issued from it keep their pictures and
 * stay valid; their template link becomes empty (on delete set null).
 */
export async function deleteTemplate(slug: string, id: string): Promise<{ ok: boolean }> {
  const organization = await organizationForAction(slug, ["owner", "manager"]);
  const parsedId = z.uuid().safeParse(id);
  if (!organization || !parsedId.success) return { ok: false };

  const sb = await createSessionServerClient();
  const { data: row } = await sb
    .from("templates")
    .select("image_path, preview_image_path, certificate_image_url, score_image_url")
    .eq("id", parsedId.data)
    .eq("tenant_id", organization.id)
    .maybeSingle();
  if (!row) return { ok: false };

  const { error } = await sb
    .from("templates")
    .delete()
    .eq("id", parsedId.data)
    .eq("tenant_id", organization.id);
  if (error) {
    console.error("[templates] delete failed:", error.message);
    return { ok: false };
  }

  const paths = Object.values(row)
    .map((value) => templateStoragePath(value as string | null))
    .filter((path): path is string => Boolean(path));
  if (paths.length > 0) {
    const removal = await sb.storage.from("templates").remove(paths);
    if (removal.error) console.error("[templates] file cleanup failed:", removal.error.message);
  }
  refresh();
  return { ok: true };
}

/** Path inside the `templates` bucket from a stored path or public URL; null when unsure. */
function templateStoragePath(value: string | null): string | null {
  if (!value) return null;
  const fromUrl = /\/storage\/v1\/object\/public\/templates\/([^?#]+)/.exec(value)?.[1] ?? null;
  const path = fromUrl ?? (/^https?:/i.test(value) ? null : value);
  if (!path || path.includes("..") || path.startsWith("/")) return null;
  return path;
}
