import { supabaseClient } from "@/lib/supabase/client";
import {
  TEMPLATE_STORAGE_COLUMNS,
  bucketStoragePathsOf,
  cleanupUnusedTemplateFiles,
  collectTemplateStoragePaths,
  type TemplateStorageRow,
} from "@/lib/supabase/storage-cleanup";
import type { Template, CreateTemplateData, UpdateTemplateData } from "./types";
import { uploadTemplateImage } from "./service";

async function rollbackUploadedTemplateUrls(urls: readonly string[]): Promise<void> {
  const paths = bucketStoragePathsOf("templates", urls);
  if (paths.length === 0) return;
  const { error } = await supabaseClient.storage.from("templates").remove(paths);
  if (error) {
    console.error("[templates] rollback upload cleanup failed:", error.message);
  }
}

// ─── Create ───────────────────────────────────────────────────────────────────

export async function createTemplate(templateData: CreateTemplateData): Promise<Template> {
  let imagePath: string | undefined;
  let previewImagePath: string | undefined;
  let certificateImagePath: string | undefined;
  let scoreImagePath: string | undefined;
  const uploadedUrls: string[] = [];

  try {
    if (templateData.is_dual_template) {
      if (templateData.certificate_image_file) {
        certificateImagePath = await uploadTemplateImage(templateData.certificate_image_file);
        uploadedUrls.push(certificateImagePath);
      }
      if (templateData.score_image_file) {
        scoreImagePath = await uploadTemplateImage(templateData.score_image_file);
        uploadedUrls.push(scoreImagePath);
      }
    } else {
      if (templateData.image_file) {
        imagePath = await uploadTemplateImage(templateData.image_file);
        uploadedUrls.push(imagePath);
      }
    }
    if (templateData.preview_image_file) {
      previewImagePath = await uploadTemplateImage(templateData.preview_image_file);
      uploadedUrls.push(previewImagePath);
    }

    const insertData: Record<string, unknown> = {
      name: templateData.name,
      category: templateData.category,
      orientation: templateData.orientation,
      tenant_id: templateData.tenant_id || null,
      is_dual_template: templateData.is_dual_template || false,
      status: "draft",
    };
    if (imagePath) insertData.image_path = imagePath;
    if (previewImagePath) insertData.preview_image_path = previewImagePath;
    if (certificateImagePath) insertData.certificate_image_url = certificateImagePath;
    if (scoreImagePath) insertData.score_image_url = scoreImagePath;

    const { data, error } = await supabaseClient
      .from("templates")
      .insert([insertData])
      .select("*")
      .single();
    if (error) throw new Error(`Failed to create template: ${error.message}`);
    return data as Template;
  } catch (err) {
    await rollbackUploadedTemplateUrls(uploadedUrls);
    throw err;
  }
}

// ─── Update ───────────────────────────────────────────────────────────────────

export async function updateTemplate(
  id: string,
  templateData: UpdateTemplateData,
): Promise<Template> {
  const replacingFiles = Boolean(
    templateData.image_file ||
    templateData.preview_image_file ||
    templateData.certificate_image_file ||
    templateData.score_image_file,
  );

  let previousRow: TemplateStorageRow | null = null;
  if (replacingFiles) {
    const { data: existing } = await supabaseClient
      .from("templates")
      .select(TEMPLATE_STORAGE_COLUMNS)
      .eq("id", id)
      .maybeSingle();
    previousRow = existing as TemplateStorageRow | null;
  }

  const updateData: Record<string, unknown> = {};

  if (templateData.name !== undefined) updateData.name = templateData.name;
  if (templateData.category !== undefined) updateData.category = templateData.category;
  if (templateData.orientation !== undefined) updateData.orientation = templateData.orientation;
  if (templateData.is_dual_template !== undefined)
    updateData.is_dual_template = templateData.is_dual_template;
  if (templateData.status !== undefined) updateData.status = templateData.status;

  const uploadedUrls: string[] = [];
  let updated: Template;
  try {
    if (templateData.image_file) {
      const url = await uploadTemplateImage(templateData.image_file);
      uploadedUrls.push(url);
      updateData.image_path = url;
    }
    if (templateData.preview_image_file) {
      const url = await uploadTemplateImage(templateData.preview_image_file);
      uploadedUrls.push(url);
      updateData.preview_image_path = url;
    }
    if (templateData.certificate_image_file) {
      const url = await uploadTemplateImage(templateData.certificate_image_file);
      uploadedUrls.push(url);
      updateData.certificate_image_url = url;
    }
    if (templateData.score_image_file) {
      const url = await uploadTemplateImage(templateData.score_image_file);
      uploadedUrls.push(url);
      updateData.score_image_url = url;
    }

    updateData.updated_at = new Date().toISOString();

    const { data, error } = await supabaseClient
      .from("templates")
      .update(updateData)
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw new Error(`Failed to update template: ${error.message}`);
    updated = data as Template;
  } catch (err) {
    await rollbackUploadedTemplateUrls(uploadedUrls);
    throw err;
  }

  if (previousRow) {
    const nextPaths = new Set(collectTemplateStoragePaths(updated));
    const replaced = collectTemplateStoragePaths(previousRow).filter((p) => !nextPaths.has(p));
    if (replaced.length > 0) {
      const cleanup = await cleanupUnusedTemplateFiles(supabaseClient, replaced);
      if (cleanup.error) {
        console.error("[templates] old asset cleanup failed after update:", cleanup.error);
      }
    }
  }

  return updated;
}

// ─── Delete ───────────────────────────────────────────────────────────────────

export async function deleteTemplate(id: string): Promise<void> {
  const { data: template, error: fetchError } = await supabaseClient
    .from("templates")
    .select(TEMPLATE_STORAGE_COLUMNS)
    .eq("id", id)
    .single();
  if (fetchError) throw new Error(`Failed to fetch template: ${fetchError.message}`);

  const { error } = await supabaseClient.from("templates").delete().eq("id", id);
  if (error) throw new Error(`Failed to delete template: ${error.message}`);

  const candidatePaths = collectTemplateStoragePaths(template as TemplateStorageRow);
  if (candidatePaths.length > 0) {
    const cleanup = await cleanupUnusedTemplateFiles(supabaseClient, candidatePaths);
    if (cleanup.error) {
      console.error("[templates] deleted template asset cleanup failed:", cleanup.error);
    }
  }
}
