import { supabaseClient } from "@/lib/supabase/client";
import { generateXIDFilename } from "@/lib/utils/generate-xid";

const BUCKET = "tenants";

/** Uploads an organization logo into `{tenantId}/logos/` and returns its storage path & public URL. */
export async function uploadTenantLogo(
  tenantId: string,
  file: File,
): Promise<{ path: string; publicUrl: string }> {
  const extension = file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1] || "png";
  const path = `${tenantId}/logos/${generateXIDFilename("logo", extension)}`;
  const { data, error } = await supabaseClient.storage
    .from(BUCKET)
    .upload(path, file, { contentType: file.type, upsert: false });
  if (error || !data) throw new Error(error?.message ?? "Logo upload failed");
  const {
    data: { publicUrl },
  } = supabaseClient.storage.from(BUCKET).getPublicUrl(data.path);
  return { path: data.path, publicUrl };
}

/** Best-effort removal of a pending/unpersisted organization logo. */
export async function removeTenantLogo(path: string): Promise<void> {
  const { error } = await supabaseClient.storage.from(BUCKET).remove([path]);
  if (error) {
    console.error("[tenants] pending logo cleanup failed:", error.message);
  }
}
