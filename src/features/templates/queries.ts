import { supabaseClient } from "@/lib/supabase/client";
import { mapInChunks, POSTGREST_IN_CHUNK } from "@/lib/utils/chunk";
import type { Template } from "./types";
import type { TemplateLayoutConfig } from "@/types/template-layout";

// ─── Read queries ─────────────────────────────────────────────────────────────

const TEMPLATE_COLUMNS =
  "id, name, category, orientation, created_at, tenant_id, image_path, preview_image_path, thumbnail_path, preview_thumbnail_path, certificate_thumbnail_path, certificate_image_url, score_image_url, is_dual_template, layout_config, layout_config_updated_at, layout_config_updated_by, is_layout_configured, status";

export async function getTemplatesForTenant(tenantId: string): Promise<Template[]> {
  if (!tenantId) return [];
  const { data, error } = await supabaseClient
    .from("templates")
    .select(TEMPLATE_COLUMNS)
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Failed to fetch templates for tenant: ${error.message}`);
  return (data as Template[]) || [];
}

export async function getTemplate(id: string): Promise<Template | null> {
  const { data, error } = await supabaseClient
    .from("templates")
    .select(TEMPLATE_COLUMNS)
    .eq("id", id)
    .single();
  if (error) {
    if (error.code === "PGRST116") return null;
    throw new Error(`Failed to fetch template: ${error.message}`);
  }
  return data as Template;
}

/** Fetches multiple templates (including `layout_config`) in chunked `.in()` queries. */
export async function getTemplatesByIds(ids: readonly string[]): Promise<Template[]> {
  if (ids.length === 0) return [];
  const uniqueIds = [...new Set(ids)];
  const chunks = await mapInChunks(uniqueIds, POSTGREST_IN_CHUNK, 4, async (part) => {
    const { data, error } = await supabaseClient
      .from("templates")
      .select(TEMPLATE_COLUMNS)
      .in("id", part);
    if (error) throw new Error(`Failed to fetch templates: ${error.message}`);
    return (data ?? []) as Template[];
  });
  const byId = new Map<string, Template>();
  for (const rows of chunks) {
    for (const row of rows) byId.set(row.id, row);
  }
  return uniqueIds.map((id) => byId.get(id)).filter((row): row is Template => Boolean(row));
}

export async function getTemplateLayout(templateId: string): Promise<TemplateLayoutConfig | null> {
  const { data, error } = await supabaseClient
    .from("templates")
    .select("layout_config")
    .eq("id", templateId)
    .single();
  if (error) throw new Error(`Failed to get layout: ${error.message}`);
  return data?.layout_config ?? null;
}
