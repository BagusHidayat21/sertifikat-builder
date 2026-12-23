/**
 * Template feature – domain types
 *
 * Extracted from lib/supabase/templates.ts so that types can be imported
 * independently from database query / upload logic.
 */
import type { TemplateLayoutConfig } from "@/types/template-layout";

export type TemplateOrientation = "landscape" | "portrait";
export type TemplateStatus = "ready" | "draft";

export interface Template {
  id: string;
  name: string;
  category: string;
  orientation: TemplateOrientation;
  created_at: string;
  tenant_id?: string | null;
  image_path?: string; // Legacy single-template image path
  preview_image_path?: string; // Optional preview (thumbnail) image
  // Thumbnail paths for optimised loading
  thumbnail_path?: string;
  preview_thumbnail_path?: string;
  certificate_thumbnail_path?: string;
  // Dual template support
  certificate_image_url?: string; // URL for certificate image (front)
  score_image_url?: string; // URL for score image (back)
  is_dual_template?: boolean;
  // Layout configuration
  layout_config?: TemplateLayoutConfig | null;
  layout_config_updated_at?: string | null;
  layout_config_updated_by?: string | null;
  is_layout_configured?: boolean;
  status?: TemplateStatus;
}

export interface CreateTemplateData {
  name: string;
  category: string;
  orientation: TemplateOrientation;
  tenant_id?: string;
  image_file?: File;
  preview_image_file?: File;
  // Dual template support
  certificate_image_file?: File;
  score_image_file?: File;
  is_dual_template?: boolean;
}

export interface UpdateTemplateData {
  name?: string;
  category?: string;
  orientation?: TemplateOrientation;
  image_file?: File;
  preview_image_file?: File;
  // Dual template support
  certificate_image_file?: File;
  score_image_file?: File;
  is_dual_template?: boolean;
  status?: TemplateStatus;
}
