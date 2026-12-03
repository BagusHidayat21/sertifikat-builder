"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { organizationForAction } from "@/lib/auth/session";
import { createSessionServerClient } from "@/lib/supabase/server";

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
