import { authFetch } from "@/lib/api/auth-fetch";
import { supabaseClient } from "@/lib/supabase/client";
import type { Certificate, CreateCertificateData, UpdateCertificateData } from "./types";
import { randomCode } from "./numbering";
import { hasTenantCertificateNumber } from "./queries";
import {
  generateCertificateNumber,
  generatePublicId,
  getCurrentUserTenantRoleForCertificate,
} from "./service";
import { CERT_SELECT_FULL } from "./selects";
import { generateXID } from "@/lib/utils/generate-xid";

// ─── Create ───────────────────────────────────────────────────────────────────

export class InsufficientCreditsError extends Error {
  constructor(message = "Insufficient credits to issue certificate") {
    super(message);
    this.name = "InsufficientCreditsError";
  }
}

export class PromoInvalidError extends Error {
  readonly code: string;
  constructor(code: string) {
    super(`Invalid promo code (${code})`);
    this.name = "PromoInvalidError";
    this.code = code;
  }
}

export class DuplicateCertificateNumberError extends Error {
  readonly certificateNo: string;
  constructor(certificateNo: string) {
    super(`Certificate with number ${certificateNo} already exists in this organization`);
    this.name = "DuplicateCertificateNumberError";
    this.certificateNo = certificateNo;
  }
}

export interface CreateCertificateOptions {
  /** Skip the extra client-side role query when the caller already verified tenant membership for a batch. */
  skipRoleCheck?: boolean;
  /** Skip pre-insert duplicate SELECTs and rely on the database unique constraints (23505). */
  skipDuplicateCheck?: boolean;
  /** Return only the certificates row without joining templates and members. */
  minimalReturn?: boolean;
  /** Defer client cache invalidation until a bulk run finishes. */
  skipCacheInvalidation?: boolean;
  /** Deterministic key so retries never double-charge the tenant wallet. */
  idempotencyKey?: string;
  /** Optional promo code applied to the issuance fee. */
  promoCode?: string;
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
    certificateNo = await generateCertificateNumber(new Date(certificateData.issue_date), {
      id: certificateData.tenant_id,
    });
  } else if (certificateData.tenant_id && !options.skipDuplicateCheck) {
    const exists = await hasTenantCertificateNumber(certificateData.tenant_id, certificateNo);
    if (exists) throw new DuplicateCertificateNumberError(certificateNo);
  }

  if (certificateData.tenant_id && !options.skipRoleCheck) {
    const role = await getCurrentUserTenantRoleForCertificate(certificateData.tenant_id);
    if (!role) throw new Error("You are not a member of this tenant");
  }

  if (!certificateData.tenant_id) {
    throw new Error("Missing required tenant_id for certificate issuance");
  }

  const xid = certificateData.xid || generateXID();
  let checkNumber = certificateData.check_number?.trim() || randomCode(10);
  const baseInsertData = {
    certificate_no: certificateNo,
    check_number: checkNumber,
    name: certificateData.name.trim(),
    description: certificateData.description?.trim() || null,
    issue_date: certificateData.issue_date,
    expired_date: certificateData.expired_date || null,
    category: certificateData.category?.trim() || null,
    batch_name: certificateData.batch_name?.trim() || null,
    template_id: certificateData.template_id || null,
    member_id: certificateData.member_id || null,
    tenant_id: certificateData.tenant_id,
    certificate_image_url:
      certificateData.certificate_image_url || certificateData.merged_image || null,
    certificate_thumbnail_url: certificateData.certificate_thumbnail_url || null,
    score_image_url: certificateData.score_image_url || null,
    score_thumbnail_url: certificateData.score_thumbnail_url || null,
    pdf_url: certificateData.pdf_url || null,
    text_layers: certificateData.text_layers || [],
    public_id: generatePublicId(),
    xid,
    is_public: true,
  };

  const idempotencyKey =
    options.idempotencyKey?.trim() || `${certificateData.tenant_id}:${xid}:${certificateNo}`;

  let data: unknown = null;
  let error: { code?: string; message?: string } | null = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const res = await supabaseClient.rpc("issue_certificate_with_credit", {
      p_tenant_id: certificateData.tenant_id,
      p_cert: { ...baseInsertData, check_number: checkNumber },
      p_idempotency_key: idempotencyKey,
      p_promo_code: options.promoCode?.trim() || null,
    });
    data = res.data;
    error = res.error;
    if (
      error &&
      error.code === "23505" &&
      (error.message ?? "").includes("check_number") &&
      attempt === 0
    ) {
      checkNumber = randomCode(10);
      continue;
    }
    break;
  }

  if (error) {
    const message = error.message ?? "";
    if (message.includes("INSUFFICIENT_CREDITS")) {
      throw new InsufficientCreditsError();
    }
    const promoMatch = message.match(/PROMO_INVALID:([a-z_]+)/);
    if (promoMatch?.[1]) {
      throw new PromoInvalidError(promoMatch[1]);
    }
    if (error.code === "23505") {
      throw new DuplicateCertificateNumberError(certificateNo);
    }
    throw new Error(`Failed to create certificate: ${message}`);
  }

  const created = data as Certificate;
  if (options.minimalReturn) return created;

  const { data: full } = await supabaseClient
    .from("certificates")
    .select(CERT_SELECT_FULL)
    .eq("id", created.id)
    .single<Certificate>();
  return full ?? created;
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
}
