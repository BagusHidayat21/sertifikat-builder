import { supabaseClient } from "@/lib/supabase/client";
import { generateXIDFilename } from "@/lib/utils/generate-xid";

const BUCKET = "profile";

/** Uploads a cropped JPEG avatar into `{profileId}/` using a unique XID filename. */
export async function uploadProfileAvatar(
  profileId: string,
  blob: Blob,
): Promise<{ path: string; publicUrl: string }> {
  const fileName = `${profileId}/${generateXIDFilename("avatar", "jpg")}`;
  const { data, error } = await supabaseClient.storage
    .from(BUCKET)
    .upload(fileName, blob, { cacheControl: "3600", upsert: false, contentType: "image/jpeg" });
  if (error || !data) throw new Error(error?.message ?? "Avatar upload failed");
  const {
    data: { publicUrl },
  } = supabaseClient.storage.from(BUCKET).getPublicUrl(data.path);
  return { path: data.path, publicUrl };
}

/** Best-effort removal of a superseded/unpersisted avatar file. */
export async function removeProfileAvatar(path: string): Promise<void> {
  const { error } = await supabaseClient.storage.from(BUCKET).remove([path]);
  if (error) {
    console.error("[profile] avatar cleanup failed:", error.message);
  }
}
