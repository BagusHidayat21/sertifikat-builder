import { supabaseClient } from "@/lib/supabase/client";
import { generateXIDFilename } from "@/lib/utils/generate-xid";

const BUCKET_NAME = "templates";
const FOLDER_PREFIX = "photo_layers";
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

export interface UploadPhotoResult {
  url: string;
  path: string;
}

/** Proxied same-origin preview URL for the shared QR placeholder image. */
export function getQRPreviewUrl(): string {
  return "/api/template-image?path=qr%2FQR.png&bucket=templates";
}

/** Uploads a template background picture (`png`/`jpeg`/`webp`) under a unique XID filename. */
export async function uploadTemplatePicture(file: File): Promise<string> {
  const extension = file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1] || "png";
  const name = generateXIDFilename("tpl", extension);
  const { error } = await supabaseClient.storage
    .from(BUCKET_NAME)
    .upload(name, file, { cacheControl: "3600", upsert: false, contentType: file.type });
  if (error) throw new Error(error.message);
  return name;
}

/** Best-effort rollback removal of uploaded template files. */
export async function removeTemplateFiles(paths: readonly string[]): Promise<void> {
  if (paths.length === 0) return;
  const { error } = await supabaseClient.storage.from(BUCKET_NAME).remove([...paths]);
  if (error) {
    console.error("[templates] storage remove error:", error.message);
  }
}

/** Uploads a photo layer asset into `photo_layers/{templateId}/` using a unique XID filename. */
export async function uploadTemplatePhoto(
  file: File,
  templateId: string,
): Promise<UploadPhotoResult> {
  if (!file.type.startsWith("image/")) {
    throw new Error("File must be an image");
  }
  if (file.size > MAX_PHOTO_BYTES) {
    throw new Error("Image size must be less than 5MB");
  }

  const rawExt = file.name.split(".").pop()?.toLowerCase() ?? "";
  const safeExt = /^(png|jpe?g|webp|svg)$/.test(rawExt) ? rawExt : "png";
  const fileName = generateXIDFilename("photo", safeExt);
  const filePath = `${FOLDER_PREFIX}/${templateId}/${fileName}`;

  const { data, error } = await supabaseClient.storage.from(BUCKET_NAME).upload(filePath, file, {
    cacheControl: "3600",
    upsert: false,
  });
  if (error) {
    console.error("[templates] photo upload error:", error);
    throw new Error(`Failed to upload image: ${error.message}`);
  }

  const {
    data: { publicUrl },
  } = supabaseClient.storage.from(BUCKET_NAME).getPublicUrl(data.path);

  return { url: publicUrl, path: data.path };
}

/** Deletes a single photo layer object from the `templates` bucket. */
export async function deleteTemplatePhoto(path: string): Promise<void> {
  const { error } = await supabaseClient.storage.from(BUCKET_NAME).remove([path]);
  if (error) {
    console.error("[templates] photo delete error:", error);
    throw new Error(`Failed to delete image: ${error.message}`);
  }
}

/** Reads natural image dimensions for an uploaded photo file, always revoking its object URL. */
export async function validateImageFile(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Failed to load image"));
    };
    img.src = url;
  });
}
