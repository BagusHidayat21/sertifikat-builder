"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { organizationForAction } from "@/lib/auth/session";
import { createSessionServerClient } from "@/lib/supabase/server";
import { storagePathsOf } from "./storage-paths";

/**
 * Deletes a certificate and its image files. Owners and managers only; the row is matched by id
 * and tenant together, so an id from another organization does nothing.
 */
export async function deleteCertificate(slug: string, id: string): Promise<{ ok: boolean }> {
  const organization = await organizationForAction(slug, ["owner", "manager"]);
  const parsedId = z.uuid().safeParse(id);
  if (!organization || !parsedId.success) return { ok: false };

  const sb = await createSessionServerClient();
  const { data: row } = await sb
    .from("certificates")
    .select(
      "certificate_image_url, certificate_thumbnail_url, score_image_url, score_thumbnail_url, pdf_url",
    )
    .eq("id", parsedId.data)
    .eq("tenant_id", organization.id)
    .maybeSingle();
  if (!row) return { ok: false };

  const { error } = await sb
    .from("certificates")
    .delete()
    .eq("id", parsedId.data)
    .eq("tenant_id", organization.id);
  if (error) {
    console.error("[certificates] delete failed:", error.message);
    return { ok: false };
  }

  // Files go after the row, so a failed removal never leaves a certificate without its picture.
  const paths = storagePathsOf(Object.values(row) as (string | null)[]);
  if (paths.length > 0) {
    const removal = await sb.storage.from("certificates").remove(paths);
    if (removal.error) console.error("[certificates] file cleanup failed:", removal.error.message);
  }
  refresh();
  return { ok: true };
}
