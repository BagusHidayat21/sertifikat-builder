import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  cleanupReplacedFiles,
  deleteCertificateSafely,
} from "@/features/certificates/delete-certificate";
import { checkTenantAccess, getSupabaseAdmin, requireUser } from "@/lib/auth/server-auth";

const CERTIFICATES_BUCKET = "certificates";

const FILE_COLUMNS =
  "certificate_image_url, certificate_thumbnail_url, score_image_url, score_thumbnail_url, pdf_url";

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

interface CertificateFileColumns {
  certificate_image_url: string | null;
  certificate_thumbnail_url: string | null;
  score_image_url: string | null;
  score_thumbnail_url: string | null;
  pdf_url: string | null;
}

function fileUrlsOf(row: CertificateFileColumns): (string | null)[] {
  return [
    row.certificate_image_url,
    row.certificate_thumbnail_url,
    row.score_image_url,
    row.score_thumbnail_url,
    row.pdf_url,
  ];
}

const textLayerSchema = z.object({
  id: z.string(),
  text: z.string(),
  x: z.number(),
  y: z.number(),
  xPercent: z.number(),
  yPercent: z.number(),
  fontSize: z.number(),
  color: z.string(),
  fontWeight: z.string(),
  fontFamily: z.string(),
  textAlign: z.enum(["left", "center", "right", "justify"]).optional(),
  maxWidth: z.number().optional(),
  lineHeight: z.number().optional(),
  letterSpacing: z.number().optional(),
  isEditing: z.boolean().optional(),
});

const updateCertificateSchema = z
  .object({
    certificate_no: z.string().trim().min(1).max(100).optional(),
    name: z.string().trim().min(1).max(200).optional(),
    description: z.string().max(1000).nullable().optional(),
    issue_date: z.string().min(1).max(32).optional(),
    expired_date: z.string().max(32).nullable().optional(),
    category: z.string().max(200).nullable().optional(),
    batch_name: z
      .string()
      .trim()
      .max(120)
      .nullable()
      .optional()
      .transform((v) => (v === "" ? null : v)),
    template_id: z.uuid().nullable().optional(),
    member_id: z.uuid().nullable().optional(),
    certificate_image_url: z.string().max(2048).nullable().optional(),
    certificate_thumbnail_url: z.string().max(2048).nullable().optional(),
    score_image_url: z.string().max(2048).nullable().optional(),
    score_thumbnail_url: z.string().max(2048).nullable().optional(),
    pdf_url: z.string().max(2048).nullable().optional(),
    text_layers: z.array(textLayerSchema).max(200).optional(),
  })
  .strict();

/**
 * Deletes a certificate and its files in the `certificates` bucket. Owners and managers of the
 * certificate's organization only. Files are removed BEFORE the DB row so a Storage failure never
 * leaves orphan objects behind; failures are reported honestly instead of returning `{ ok: true }`.
 */
export async function DELETE(
  request: NextRequest,
  ctx: RouteContext<"/api/certificates/[certificateId]">,
) {
  const user = await requireUser(request);
  if (!user.ok) return user.response;

  const parsed = z.uuid().safeParse((await ctx.params).certificateId);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Invalid certificate" }, { status: 400 });
  }
  const id = parsed.data;

  const admin = getSupabaseAdmin();
  const { data: row, error: readError } = await admin
    .from("certificates")
    .select(`tenant_id, ${FILE_COLUMNS}`)
    .eq("id", id)
    .maybeSingle();
  if (readError) {
    console.error("[api/certificates] read failed:", readError.message);
    return NextResponse.json({ ok: false, error: "Failed to delete certificate" }, { status: 500 });
  }
  if (!row) return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });

  const access = await checkTenantAccess(user.ctx, row.tenant_id, ["owner", "manager"]);
  if (!access.ok) return access.response;

  const result = await deleteCertificateSafely(
    {
      removeFiles: async (paths) => {
        const { error } = await admin.storage.from(CERTIFICATES_BUCKET).remove(paths);
        return { error: error ? error.message : null };
      },
      deleteRow: async () => {
        const { error } = await admin
          .from("certificates")
          .delete()
          .eq("id", id)
          .eq("tenant_id", row.tenant_id);
        return { error: error ? error.message : null };
      },
    },
    fileUrlsOf(row),
  );

  if (!result.ok) {
    if (result.status === "storage_failed") {
      console.error("[api/certificates] file cleanup failed (DB row kept):", result.error);
      return NextResponse.json(
        {
          ok: false,
          status: result.status,
          error: "Failed to delete certificate files",
          failedPaths: result.failedPaths,
        },
        { status: 502 },
      );
    }
    if (result.status === "partial") {
      console.error("[api/certificates] DB delete failed after file cleanup:", result.error);
      return NextResponse.json(
        {
          ok: false,
          status: result.status,
          error: "Certificate files were removed, but the database record could not be deleted",
          deletedPaths: result.deletedPaths,
        },
        { status: 500 },
      );
    }
    console.error("[api/certificates] delete failed:", result.error);
    return NextResponse.json(
      { ok: false, status: result.status, error: "Failed to delete certificate" },
      { status: 500 },
    );
  }

  return NextResponse.json({
    ok: true,
    status: result.status,
    deletedPaths: result.deletedPaths,
  });
}

/**
 * Updates a certificate (owners and managers of its organization only) and deletes any old files
 * in the `certificates` bucket that were replaced after the updated row is saved.
 */
export async function PATCH(
  request: NextRequest,
  ctx: RouteContext<"/api/certificates/[certificateId]">,
) {
  const user = await requireUser(request);
  if (!user.ok) return user.response;

  const parsedId = z.uuid().safeParse((await ctx.params).certificateId);
  if (!parsedId.success) {
    return NextResponse.json({ ok: false, error: "Invalid certificate" }, { status: 400 });
  }
  const id = parsedId.data;

  const rawBody: unknown = await request.json().catch(() => null);
  const parsedBody = updateCertificateSchema.safeParse(rawBody);
  if (!parsedBody.success) {
    return NextResponse.json({ ok: false, error: "Invalid update payload" }, { status: 400 });
  }

  const admin = getSupabaseAdmin();
  const { data: existing, error: readError } = await admin
    .from("certificates")
    .select(`tenant_id, certificate_no, ${FILE_COLUMNS}`)
    .eq("id", id)
    .maybeSingle();
  if (readError) {
    console.error("[api/certificates] read for update failed:", readError.message);
    return NextResponse.json({ ok: false, error: "Failed to update certificate" }, { status: 500 });
  }
  if (!existing) return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });

  const access = await checkTenantAccess(user.ctx, existing.tenant_id, ["owner", "manager"]);
  if (!access.ok) return access.response;

  const payload = parsedBody.data;
  if (payload.certificate_no && payload.certificate_no !== existing.certificate_no) {
    const { data: duplicate, error: dupError } = await admin
      .from("certificates")
      .select("id")
      .eq("certificate_no", payload.certificate_no)
      .neq("id", id)
      .maybeSingle();
    if (dupError) {
      console.error("[api/certificates] duplicate check failed:", dupError.message);
      return NextResponse.json(
        { ok: false, error: "Failed to update certificate" },
        { status: 500 },
      );
    }
    if (duplicate) {
      return NextResponse.json(
        { ok: false, error: `Certificate with number ${payload.certificate_no} already exists` },
        { status: 409 },
      );
    }
  }

  const updateFields: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(payload)) {
    if (value === undefined) continue;
    updateFields[key] = key === "expired_date" && value === "" ? null : value;
  }

  if (Object.keys(updateFields).length === 0) {
    return NextResponse.json({ ok: false, error: "No fields to update" }, { status: 400 });
  }

  const { data: updated, error: updateError } = await admin
    .from("certificates")
    .update(updateFields)
    .eq("id", id)
    .eq("tenant_id", existing.tenant_id)
    .select(CERT_SELECT_FULL)
    .single();
  if (updateError || !updated) {
    console.error("[api/certificates] update failed:", updateError?.message ?? "no row returned");
    return NextResponse.json({ ok: false, error: "Failed to update certificate" }, { status: 500 });
  }

  const cleanup = await cleanupReplacedFiles(
    async (paths) => {
      const { error } = await admin.storage.from(CERTIFICATES_BUCKET).remove(paths);
      return { error: error ? error.message : null };
    },
    fileUrlsOf(existing),
    fileUrlsOf(updated as CertificateFileColumns),
  );

  if (!cleanup.ok) {
    console.error("[api/certificates] old file cleanup failed after update:", cleanup.error);
    return NextResponse.json({
      ok: true,
      status: "partial_cleanup",
      certificate: updated,
      removedPaths: [],
      failedCleanupPaths: cleanup.failedPaths,
    });
  }

  return NextResponse.json({
    ok: true,
    status: "updated",
    certificate: updated,
    removedPaths: cleanup.removedPaths,
  });
}
