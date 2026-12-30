/**
 * Certificate feature – domain types
 *
 * Extracted from lib/supabase/certificates.ts so that types can be imported
 * independently from database query logic.
 */
import type { Member } from "@/features/members";
import type { Template } from "@/features/templates";
import type { DateFormat } from "@/types/certificate-generator";

export type IssueDateFormat = "dd-mm-yyyy" | "mm-dd-yyyy" | "yyyy-mm-dd" | "dd-indonesian-yyyy";

export const ISSUE_DATE_FORMATS: IssueDateFormat[] = [
  "dd-mm-yyyy",
  "mm-dd-yyyy",
  "yyyy-mm-dd",
  "dd-indonesian-yyyy",
];

export interface IssueGenerateParams {
  template: Template;
  dataSource: "excel" | "member";
  dateFormat: DateFormat;
  excelData?: Array<Record<string, unknown>>;
  member?: Member;
  members?: Member[];
  certificateData?: {
    certificate_no: string;
    description: string;
    issue_date: string;
    expired_date: string;
    /** True when the certificate never expires; stops the generator's 3-year default. */
    no_expiry?: boolean;
  };
  scoreDataMap?: Record<string, Record<string, string>>;
  excelMainMapping?: Record<string, string>;
  excelScoreMapping?: Record<string, string>;
  /** Optional group/batch name stored on every certificate created in this run. */
  batchName?: string;
  /** Whether to include `signature` photo layers on generated certificates (default: true). */
  includeSignatures?: boolean;
}

export interface TextLayer {
  id: string;
  text: string;
  x: number;
  y: number;
  xPercent: number; // Normalized X position (0-1)
  yPercent: number; // Normalized Y position (0-1)
  fontSize: number;
  color: string;
  fontWeight: string;
  fontFamily: string;
  textAlign?: "left" | "center" | "right" | "justify";
  maxWidth?: number;
  lineHeight?: number;
  isEditing?: boolean;
}

/**
 * The inputs a certificate was rendered from, saved at generation so an edit can render the front,
 * back and PDF again. The edited fields (name, number, dates, description) come from the row itself.
 */
export interface CertificateRenderData {
  version: 1;
  /** `layout_config.lastSavedAt` when the certificate was issued; tells if the layout changed since. */
  layoutSavedAt: string | null;
  dateFormat: string;
  memberName: string;
  /** Raw certificate input, including extra keys such as `nilai`. */
  certData: Record<string, string>;
  excelRowData?: Record<string, string>;
  scoreData?: Record<string, string>;
  /** Numbering variables (registration numbers etc.). `verify_url` and `nama_kapital` are recomputed. */
  numberingVars: Record<string, string>;
  /** Whether digital signature photo layers were included when issued (default: true). */
  includeSignatures?: boolean;
}

export interface Certificate {
  id: string;
  certificate_no: string;
  name: string;
  description: string | null;
  issue_date: string;
  expired_date: string | null;
  category: string | null;
  batch_name?: string | null;
  template_id: string | null;
  member_id: string | null;
  tenant_id?: string | null;
  certificate_image_url: string | null; // PNG master (high quality)
  certificate_thumbnail_url?: string | null; // WebP preview (web optimized)
  score_image_url: string | null; // PNG score master (dual templates)
  score_thumbnail_url?: string | null; // WebP score preview (dual templates)
  pdf_url?: string | null; // Vector PDF (all pages), when the template has PDF backgrounds
  text_layers: TextLayer[];
  created_at: string;
  updated_at: string;
  created_by: string | null;
  public_id: string;
  xid?: string | null; // Short XID for compact URLs (/c/{xid})
  check_number?: string | null; // Globally unique verification code for /verify/ URLs and QR codes
  issuer_name?: string | null; // Denormalized tenant name snapshot for public disambiguation
  is_public: boolean;
  // Optional joined relations
  members?: {
    id?: string;
    name?: string;
    email?: string;
    organization?: string;
    phone?: string | null;
    job?: string | null;
    city?: string | null;
  } | null;
  templates?: {
    id?: string;
    name?: string;
    category?: string | null;
    orientation?: string | null;
  } | null;
}

export interface CreateCertificateData {
  certificate_no?: string; // Optional – auto-generated if not provided
  check_number?: string; // Optional – auto-generated for templates using custom numbering
  name: string;
  description?: string;
  issue_date: string;
  expired_date?: string;
  category?: string;
  batch_name?: string | null;
  template_id?: string;
  member_id?: string;
  tenant_id?: string;
  certificate_image_url?: string; // PNG master
  certificate_thumbnail_url?: string; // WebP preview
  score_image_url?: string; // PNG score master (dual templates)
  score_thumbnail_url?: string; // WebP score preview (dual templates)
  pdf_url?: string; // Vector PDF (all pages)
  text_layers?: TextLayer[];
  merged_image?: string; // Support for merged image (data URL)
  /** Short id for /c/{xid}, chosen before uploading so the files are named after it. */
  xid?: string;
}

export interface UpdateCertificateData {
  certificate_no?: string;
  check_number?: string;
  name?: string;
  description?: string;
  issue_date?: string;
  expired_date?: string;
  category?: string;
  batch_name?: string | null;
  template_id?: string;
  member_id?: string;
  certificate_image_url?: string;
  certificate_thumbnail_url?: string;
  score_image_url?: string; // For dual templates
  score_thumbnail_url?: string;
  pdf_url?: string;
  text_layers?: TextLayer[];
}

export interface SearchFilters {
  keyword?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  tenant_id?: string;
}

// PUBLIC search – for unauthenticated users searching across all tenants (no tenant_id)
export interface PublicSearchFilters {
  keyword?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
}
