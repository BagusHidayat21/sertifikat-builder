import { authFetch } from "@/lib/api/auth-fetch";
import { supabaseClient } from "@/lib/supabase/client";
import type { Certificate, CreateCertificateData, UpdateCertificateData } from "./types";
import { getCertificateByNumber } from "./queries";
import {
  generateCertificateNumber,
  generatePublicId,
  getCurrentUserTenantRoleForCertificate,
  invalidateCertificatesCache,
} from "./service";
import { generateXID } from "@/lib/utils/generate-xid";

const CERT_SELECT_FULL = `
  *,
  templates (
    id,
    name,
    category,
    orientation
  ),
  members:members(*)
`;

// ─── Create ───────────────────────────────────────────────────────────────────

export interface CreateCertificateOptions {
  /** Skip the extra client-side role query when the caller already verified tenant membership for a batch. */
  skipRoleCheck?: boolean;
  /** Skip pre-insert duplicate SELECTs and rely on the database unique constraints (23505). */
  skipDuplicateCheck?: boolean;
  /** Return only the certificates row without joining templates and members. */
  minimalReturn?: boolean;
  /** Defer client cache invalidation until a bulk run finishes. */
  skipCacheInvalidation?: boolean;
}

export async function createCertificate(
  certificateData: CreateCertificateData,
  options: CreateCertificateOptions = {},
): Promise<Certificate> {
  if (!certificateData.name?.trim() || !certificateData.issue_date) {
    throw new Error("Missing required fields: name and issue_date are required");
  }

  let certificateNo = certificateData.certificate_no?.trim();
  if (!certificateNo) {
    certificateNo = await generateCertificateNumber(new Date(certificateData.issue_date));
  } else if (!options.skipDuplicateCheck) {
    const existing = await getCertificateByNumber(certificateNo);
    if (existing) throw new Error(`Certificate with number ${certificateNo} already exists`);
  }

  if (certificateData.tenant_id && !options.skipRoleCheck) {
    const role = await getCurrentUserTenantRoleForCertificate(certificateData.tenant_id);
    if (!role) throw new Error("You are not a member of this tenant");
  }

  const insertData = {
    certificate_no: certificateNo,
    check_number: certificateData.check_number?.trim() || null,
    name: certificateData.name.trim(),
    description: certificateData.description?.trim() || null,
    issue_date: certificateData.issue_date,
    expired_date: certificateData.expired_date || null,
    category: certificateData.category?.trim() || null,
    batch_name: certificateData.batch_name?.trim() || null,
    template_id: certificateData.template_id || null,
    member_id: certificateData.member_id || null,
    tenant_id: certificateData.tenant_id || null,
    certificate_image_url:
      certificateData.certificate_image_url || certificateData.merged_image || null,
    certificate_thumbnail_url: certificateData.certificate_thumbnail_url || null,
    score_image_url: certificateData.score_image_url || null,
    score_thumbnail_url: certificateData.score_thumbnail_url || null,
    pdf_url: certificateData.pdf_url || null,
    text_layers: certificateData.text_layers || [],
    public_id: generatePublicId(),
    xid: certificateData.xid || generateXID(),
    is_public: true,
  };

  const selectColumns: string = options.minimalReturn ? "*" : CERT_SELECT_FULL;
  const { data, error } = await supabaseClient
    .from("certificates")
    .insert([insertData])
    .select(selectColumns)
    .single<Certificate>();

  if (error) {
    if (error.code === "23505") {
      throw new Error(`Certificate with number ${certificateNo} already exists`);
    }
    throw new Error(`Failed to create certificate: ${error.message}`);
  }
  if (!options.skipCacheInvalidation) {
    await invalidateCertificatesCache();
  }
  return data;
}

// ─── Update ───────────────────────────────────────────────────────────────────

interface CertificateMutationResponse {
  ok?: boolean;
  status?: string;
  error?: string;
  certificate?: Certificate;
  failedPaths?: string[];
  deletedPaths?: string[];
  failedCleanupPaths?: string[];
}

export class CertificateDeleteError extends Error {
  readonly status?: string;
  readonly failedPaths: string[];
  readonly deletedPaths: string[];

  constructor(
    message: string,
    details?: { status?: string; failedPaths?: string[]; deletedPaths?: string[] },
  ) {
    super(message);
    this.name = "CertificateDeleteError";
    this.status = details?.status;
    this.failedPaths = details?.failedPaths ?? [];
    this.deletedPaths = details?.deletedPaths ?? [];
  }
}

export async function updateCertificate(
  id: string,
  certificateData: UpdateCertificateData,
): Promise<Certificate> {
  const payload: Record<string, unknown> = {
    certificate_no: certificateData.certificate_no,
    name: certificateData.name,
    description: certificateData.description,
    issue_date: certificateData.issue_date,
    expired_date: certificateData.expired_date,
    category: certificateData.category,
    template_id: certificateData.template_id,
    member_id: certificateData.member_id,
    certificate_image_url: certificateData.certificate_image_url,
    certificate_thumbnail_url: certificateData.certificate_thumbnail_url,
    score_image_url: certificateData.score_image_url,
    score_thumbnail_url: certificateData.score_thumbnail_url,
    pdf_url: certificateData.pdf_url,
    text_layers: certificateData.text_layers,
  };

  for (const key of Object.keys(payload)) {
    if (payload[key] === undefined) delete payload[key];
  }

  const response = await authFetch(`/api/certificates/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const body = (await response.json().catch(() => null)) as CertificateMutationResponse | null;

  if (!response.ok || !body?.ok || !body.certificate) {
    throw new Error(body?.error ?? `Failed to update certificate (${response.status})`);
  }
  await invalidateCertificatesCache();
  return body.certificate;
}

// ─── Delete ───────────────────────────────────────────────────────────────────

/** Deletes a certificate and its files, through the server (the bucket is server-only). */
export async function deleteCertificate(id: string): Promise<void> {
  const response = await authFetch(`/api/certificates/${id}`, { method: "DELETE" });
  const body = (await response.json().catch(() => null)) as CertificateMutationResponse | null;
  if (!response.ok || !body?.ok) {
    throw new CertificateDeleteError(
      body?.error ?? `Failed to delete certificate (${response.status})`,
      {
        status: body?.status,
        failedPaths: body?.failedPaths,
        deletedPaths: body?.deletedPaths,
      },
    );
  }
  await invalidateCertificatesCache();
}

// ─── Availability checks ──────────────────────────────────────────────────────

export async function isCertificateNumberAvailable(certificateNo: string): Promise<boolean> {
  const existing = await getCertificateByNumber(certificateNo);
  return existing === null;
}

export async function isCheckNumberAvailable(checkNumber: string): Promise<boolean> {
  const existing = await getCertificateByNumber(checkNumber);
  return existing === null;
}
