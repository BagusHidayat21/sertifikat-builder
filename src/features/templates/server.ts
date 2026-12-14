import "server-only";

import { cache } from "react";
import { createSessionServerClient } from "@/lib/supabase/server";
import { searchPattern } from "@/lib/utils/list-params";
import type { Template } from "./types";

/** A template as the dashboard's library shows it. */
export interface TemplateCard {
  id: string;
  name: string;
  category: string;
  orientation: "landscape" | "portrait";
  dual: boolean;
  ready: boolean;
  /** Same-origin address of the picture (through /api/template-image), or null. */
  image: string | null;
  /** Same-origin address of the back/score picture (dual templates), or null. */
  scoreImage: string | null;
  certificates: number;
  updatedAt: string;
}

const COLUMNS =
  "id, name, category, orientation, is_dual_template, status, is_layout_configured, image_path, certificate_image_url, score_image_url, updated_at, certificates(count)";

function proxyTemplatePicture(raw: unknown): string | null {
  const path = typeof raw === "string" && raw.trim() ? raw.trim() : null;
  return path ? `/api/template-image?path=${encodeURIComponent(path)}&bucket=templates` : null;
}

function pictureOf(row: { image_path: unknown; certificate_image_url: unknown }): string | null {
  return proxyTemplatePicture(row.image_path ?? row.certificate_image_url);
}

function toCard(row: Record<string, unknown>): TemplateCard {
  return {
    id: row.id as string,
    name: row.name as string,
    category: row.category as string,
    orientation: row.orientation === "portrait" ? "portrait" : "landscape",
    dual: Boolean(row.is_dual_template),
    ready: row.status === "ready" || Boolean(row.is_layout_configured),
    image: pictureOf(row as { image_path: unknown; certificate_image_url: unknown }),
    scoreImage: proxyTemplatePicture(row.score_image_url),
    certificates: (row.certificates as { count: number }[] | null)?.[0]?.count ?? 0,
    updatedAt: row.updated_at as string,
  };
}

/** Every template of an organization, recently changed first, optionally filtered by name. */
export const listTemplates = cache(async (tenantId: string, q: string): Promise<TemplateCard[]> => {
  const sb = await createSessionServerClient();
  let query = sb
    .from("templates")
    .select(COLUMNS)
    .eq("tenant_id", tenantId)
    .order("updated_at", { ascending: false })
    .limit(200);
  const pattern = searchPattern(q);
  if (pattern) query = query.or(`name.ilike.${pattern},category.ilike.${pattern}`);
  const { data, error } = await query;
  if (error) throw new Error(`Loading templates failed: ${error.message}`);
  return (data ?? []).map((row) => toCard(row as Record<string, unknown>));
});

/** One template of the organization (null when it belongs elsewhere or does not exist). */
export const getTemplateCard = cache(
  async (tenantId: string, id: string): Promise<TemplateCard | null> => {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
    const sb = await createSessionServerClient();
    const { data, error } = await sb
      .from("templates")
      .select(COLUMNS)
      .eq("tenant_id", tenantId)
      .eq("id", id)
      .maybeSingle();
    if (error) throw new Error(`Loading the template failed: ${error.message}`);
    return data ? toCard(data as Record<string, unknown>) : null;
  },
);

/** A template that can be issued from now, with everything the generator needs. */
export interface IssueTemplate {
  /** The full row (layout included), as the browser-side generator expects it. */
  template: Template;
  image: string | null;
  updatedAt: string;
}

/** Templates whose layout is finished, recently changed first. */
export const listIssueTemplates = cache(async (tenantId: string): Promise<IssueTemplate[]> => {
  const sb = await createSessionServerClient();
  const { data, error } = await sb
    .from("templates")
    .select("*")
    .eq("tenant_id", tenantId)
    .or("status.eq.ready,is_layout_configured.eq.true")
    .order("updated_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(`Loading templates for issuing failed: ${error.message}`);
  return (data ?? [])
    .filter((row) => Boolean((row as { layout_config?: unknown }).layout_config))
    .map((row) => ({
      template: row as Template,
      image: pictureOf(row as { image_path: unknown; certificate_image_url: unknown }),
      updatedAt: (row as { updated_at: string }).updated_at,
    }));
});
