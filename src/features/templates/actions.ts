"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { organizationForAction } from "@/lib/auth/session";
import { createSessionServerClient } from "@/lib/supabase/server";
import { mapInChunks } from "@/lib/utils/chunk";
import {
  TEMPLATE_STORAGE_COLUMNS,
  cleanupUnusedTemplateFiles,
  collectTemplateStoragePaths,
  type TemplateStorageRow,
} from "@/lib/supabase/storage-cleanup";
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

const updateDetailsSchema = detailsSchema.extend({
  front: storageName.optional(),
  back: storageName.optional(),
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
): Promise<{ ok: boolean; id?: string; slug?: string }> {
  const organization = await organizationForAction(slug);
  const parsed = createSchema.safeParse(input);
  if (!organization || !parsed.success || !parsed.data.front) return { ok: false };
  const { name, category, orientation, front, back } = parsed.data;

  const sb = await createSessionServerClient();
  const payload: Record<string, unknown> = {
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
  };
  let createdRow: { id: string; slug?: string } | null = null;
  const firstInsert = await sb.from("templates").insert(payload).select("id, slug").single();
  let error = firstInsert.error;
  if (error?.code === "42703" || error?.code === "PGRST204") {
    const legacy = await sb.from("templates").insert(payload).select("id").single();
    createdRow = legacy.data as { id: string } | null;
    error = legacy.error;
  } else {
    createdRow = firstInsert.data as { id: string; slug?: string } | null;
  }
  if (error || !createdRow) {
    console.error("[templates] create failed:", error?.message);
    return { ok: false };
  }
  refresh();
  return {
    ok: true,
    id: createdRow.id,
    slug: typeof createdRow.slug === "string" ? createdRow.slug : createdRow.id,
  };
}

/** Renames a template, changes its category/orientation, or replaces its front/back pictures. */
export async function updateTemplateDetails(
  slug: string,
  id: string,
  input: unknown,
): Promise<{ ok: boolean }> {
  const organization = await organizationForAction(slug);
  const parsedId = z.uuid().safeParse(id);
  const parsed = updateDetailsSchema.safeParse(input);
  if (!organization || !parsedId.success || !parsed.success) return { ok: false };

  const sb = await createSessionServerClient();
  const { name, category, orientation, front, back } = parsed.data;
  const replacingImages = Boolean(front || back);

  type ExistingTemplateAssets = TemplateStorageRow & {
    is_dual_template?: boolean | null;
  };
  let existing: ExistingTemplateAssets | null = null;

  if (replacingImages) {
    const { data, error: readError } = await sb
      .from("templates")
      .select(`is_dual_template, ${TEMPLATE_STORAGE_COLUMNS}`)
      .eq("id", parsedId.data)
      .eq("tenant_id", organization.id)
      .maybeSingle();
    if (readError || !data) {
      if (readError) console.error("[templates] update lookup failed:", readError.message);
      return { ok: false };
    }
    existing = data as unknown as ExistingTemplateAssets;
  }

  const updatePayload: Record<string, unknown> = { name, category, orientation };
  if (existing && replacingImages) {
    const isDual = Boolean(existing.is_dual_template) || Boolean(back);
    if (front) {
      if (isDual || existing.certificate_image_url) {
        updatePayload.certificate_image_url = publicUrl(front);
        if (existing.image_path) updatePayload.image_path = null;
      } else {
        updatePayload.image_path = front;
      }
    }
    if (back) {
      updatePayload.is_dual_template = true;
      updatePayload.score_image_url = publicUrl(back);
      if (!front && existing.image_path && !existing.certificate_image_url) {
        updatePayload.certificate_image_url = publicUrl(existing.image_path);
        updatePayload.image_path = null;
      }
    }
  }

  const { data: updated, error } = await sb
    .from("templates")
    .update(updatePayload)
    .eq("id", parsedId.data)
    .eq("tenant_id", organization.id)
    .select(TEMPLATE_STORAGE_COLUMNS)
    .single();
  if (error || !updated) {
    console.error("[templates] update failed:", error?.message ?? "no row returned");
    return { ok: false };
  }

  if (existing && replacingImages) {
    const nextPaths = new Set(collectTemplateStoragePaths(updated));
    const replaced = collectTemplateStoragePaths(existing).filter((p) => !nextPaths.has(p));
    if (replaced.length > 0) {
      const cleanup = await cleanupUnusedTemplateFiles(sb, replaced);
      if (cleanup.error) {
        console.error("[templates] replaced image cleanup failed:", cleanup.error);
      }
    }
  }

  refresh();
  return { ok: true };
}

/**
 * Duplicates a template inside the same organization. Clones all referenced `templates`-bucket
 * assets (background images, vector PDFs, and photo layers) to fresh paths so editing or deleting
 * the copy never affects the original, and vice versa.
 */
export async function duplicateTemplate(
  slug: string,
  id: string,
): Promise<{ ok: boolean; id?: string; slug?: string }> {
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
  const inFlightBySourcePath = new Map<string, Promise<string | null>>();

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

    let pending = inFlightBySourcePath.get(ref.path);
    if (!pending) {
      const ext = assetExtension(ref.path);
      const destPath = options.prefix
        ? `${options.prefix}/${generateXIDFilename("photo", ext)}`
        : generateXIDFilename("tpl", ext);

      pending = sb.storage
        .from("templates")
        .copy(ref.path, destPath)
        .then(({ error: copyError }) => {
          if (copyError) {
            console.error("[templates] asset clone failed:", ref.path, copyError.message);
            return null;
          }
          copiedPaths.push(destPath);
          return destPath;
        });
      inFlightBySourcePath.set(ref.path, pending);
    }

    const destPath = await pending;
    if (!destPath) {
      return options.required ? { ok: false, value: null } : { ok: true, value: null };
    }
    return { ok: true, value: ref.isUrl ? publicUrl(destPath) : destPath };
  }

  async function rollbackCopied(): Promise<void> {
    if (copiedPaths.length === 0) return;
    const { error: cleanupError } = await sb.storage.from("templates").remove(copiedPaths);
    if (cleanupError) {
      console.error("[templates] duplicate rollback cleanup failed:", cleanupError.message);
    }
  }

  const [
    imagePath,
    previewImagePath,
    certImageUrl,
    scoreImageUrl,
    thumbPath,
    previewThumbPath,
    certThumbPath,
  ] = await Promise.all([
    cloneAsset(source.image_path as string | null, { required: true }),
    cloneAsset(source.preview_image_path as string | null, { required: false }),
    cloneAsset(source.certificate_image_url as string | null, { required: true }),
    cloneAsset(source.score_image_url as string | null, {
      required: Boolean(source.is_dual_template),
    }),
    cloneAsset(source.thumbnail_path as string | null, { required: false }),
    cloneAsset(source.preview_thumbnail_path as string | null, { required: false }),
    cloneAsset(source.certificate_thumbnail_path as string | null, { required: false }),
  ]);

  if (!imagePath.ok || !certImageUrl.ok || !scoreImageUrl.ok) {
    await rollbackCopied();
    return { ok: false };
  }

  const rawLayout = (source.layout_config as TemplateLayoutConfig | null) ?? null;
  const remappedUrls = new Map<string, string>();
  const layoutUrls = collectLayoutAssetUrls(rawLayout);
  const layoutResults = await mapInChunks(layoutUrls, 1, 4, async ([url]) => {
    const isPhotoLayer = url.includes("/photo_layers/");
    const cloned = await cloneAsset(url, {
      required: true,
      prefix: isPhotoLayer ? `photo_layers/${copyGroup}` : undefined,
    });
    return { url, cloned };
  });
  for (const { url, cloned } of layoutResults) {
    if (!cloned.ok) {
      await rollbackCopied();
      return { ok: false };
    }
    if (cloned.value) remappedUrls.set(url, cloned.value);
  }

  const now = new Date().toISOString();
  const clonedLayout = cloneLayoutConfig(rawLayout, (url) => remappedUrls.get(url) ?? url, now);

  const duplicatePayload = {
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
  };
  let { data: created, error: insertError } = await sb
    .from("templates")
    .insert(duplicatePayload)
    .select("id, slug")
    .single();
  if (insertError?.code === "42703" || insertError?.code === "PGRST204") {
    const legacy = await sb.from("templates").insert(duplicatePayload).select("id").single();
    created = legacy.data as typeof created;
    insertError = legacy.error;
  }

  if (insertError || !created) {
    console.error("[templates] duplicate insert failed:", insertError?.message);
    await rollbackCopied();
    return { ok: false };
  }

  refresh();
  return {
    ok: true,
    id: created.id as string,
    slug: typeof created.slug === "string" ? created.slug : (created.id as string),
  };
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
    .select(TEMPLATE_STORAGE_COLUMNS)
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

  const paths = collectTemplateStoragePaths(row);
  if (paths.length > 0) {
    const cleanup = await cleanupUnusedTemplateFiles(sb, paths);
    if (cleanup.error) console.error("[templates] file cleanup failed:", cleanup.error);
  }
  refresh();
  return { ok: true };
}
