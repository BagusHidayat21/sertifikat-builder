import "server-only";

import { cache } from "react";
import { z } from "zod";
import { asRecord } from "@/lib/supabase/relation";
import { createSessionServerClient } from "@/lib/supabase/server";
import { searchPattern } from "@/lib/utils/list-params";
import type { Template } from "./types";

/** A template as the dashboard's library shows it. */
export interface TemplateCard {
  id: string;
  slug: string;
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

const COLUMNS_WITH_SLUG =
  "id, slug, name, category, orientation, is_dual_template, status, is_layout_configured, image_path, certificate_image_url, score_image_url, updated_at, certificates(count)";
const COLUMNS_LEGACY =
  "id, name, category, orientation, is_dual_template, status, is_layout_configured, image_path, certificate_image_url, score_image_url, updated_at, certificates(count)";

function isMissingColumn(error: { code?: string } | null): boolean {
  return error?.code === "42703" || error?.code === "PGRST204";
}

function proxyTemplatePicture(raw: unknown): string | null {
  const path = typeof raw === "string" && raw.trim() ? raw.trim() : null;
  return path ? `/api/template-image?path=${encodeURIComponent(path)}&bucket=templates` : null;
}

function pictureOf(row: { image_path: unknown; certificate_image_url: unknown }): string | null {
  return proxyTemplatePicture(row.image_path ?? row.certificate_image_url);
}

function toCard(raw: unknown): TemplateCard {
  const row = asRecord(raw) ?? {};
  const id = row.id as string;
  const rawSlug = typeof row.slug === "string" && row.slug.trim() ? row.slug.trim() : id;
  return {
    id,
    slug: rawSlug,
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
  const buildQuery = (columns: string) => {
    let query = sb
      .from("templates")
      .select(columns)
      .eq("tenant_id", tenantId)
      .order("updated_at", { ascending: false })
      .limit(200);
    const pattern = searchPattern(q);
    if (pattern) query = query.or(`name.ilike.${pattern},category.ilike.${pattern}`);
    return query;
  };
  let { data, error } = await buildQuery(COLUMNS_WITH_SLUG);
  if (isMissingColumn(error)) {
    ({ data, error } = await buildQuery(COLUMNS_LEGACY));
  }
  if (error) throw new Error(`Loading templates failed: ${error.message}`);
  return (data ?? []).map(toCard);
});

const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** One template of the organization resolved by either slug or UUID (null when missing). */
export const getTemplateCard = cache(
  async (tenantId: string, idOrSlug: string): Promise<TemplateCard | null> => {
    const isUuid = z.uuid().safeParse(idOrSlug).success;
    const isSlug = !isUuid && idOrSlug.length <= 64 && SLUG_RE.test(idOrSlug);
    if (!isUuid && !isSlug) return null;

    const sb = await createSessionServerClient();
    if (isUuid) {
      let { data, error } = await sb
        .from("templates")
        .select(COLUMNS_WITH_SLUG)
        .eq("tenant_id", tenantId)
        .eq("id", idOrSlug)
        .maybeSingle();
      if (isMissingColumn(error)) {
        ({ data, error } = await sb
          .from("templates")
          .select(COLUMNS_LEGACY)
          .eq("tenant_id", tenantId)
          .eq("id", idOrSlug)
          .maybeSingle());
      }
      if (error) throw new Error(`Loading the template failed: ${error.message}`);
      return data ? toCard(data) : null;
    }

    const { data, error } = await sb
      .from("templates")
      .select(COLUMNS_WITH_SLUG)
      .eq("tenant_id", tenantId)
      .eq("slug", idOrSlug)
      .maybeSingle();
    if (isMissingColumn(error)) return null;
    if (error) throw new Error(`Loading the template failed: ${error.message}`);
    return data ? toCard(data) : null;
  },
);

/** A template that can be issued from now, with everything the generator needs. */
export interface IssueTemplate {
  /** The full row (layout included), as the browser-side generator expects it. */
  template: Template;
  image: string | null;
  updatedAt: string;
}

const ISSUE_TEMPLATE_COLUMNS =
  "id, name, category, orientation, created_at, updated_at, tenant_id, image_path, preview_image_path, thumbnail_path, preview_thumbnail_path, certificate_thumbnail_path, certificate_image_url, score_image_url, is_dual_template, layout_config, layout_config_updated_at, layout_config_updated_by, is_layout_configured, status";

/** Templates whose layout is finished, recently changed first. */
export const listIssueTemplates = cache(async (tenantId: string): Promise<IssueTemplate[]> => {
  const sb = await createSessionServerClient();
  const { data, error } = await sb
    .from("templates")
    .select(ISSUE_TEMPLATE_COLUMNS)
    .eq("tenant_id", tenantId)
    .not("layout_config", "is", null)
    .or("status.eq.ready,is_layout_configured.eq.true")
    .order("updated_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(`Loading templates for issuing failed: ${error.message}`);
  return (data ?? []).map((row) => ({
    template: row as Template,
    image: pictureOf(row as { image_path: unknown; certificate_image_url: unknown }),
    updatedAt: (row as { updated_at: string }).updated_at,
  }));
});
