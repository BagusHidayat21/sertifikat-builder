import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { storagePathsOf } from "@/features/certificates/storage-paths";
import { checkTenantAccess, getSupabaseAdmin, requireUser } from "@/lib/auth/server-auth";

const FILE_COLUMNS =
  "certificate_image_url, certificate_thumbnail_url, score_image_url, score_thumbnail_url, pdf_url";

/**
 * Deletes a certificate and its files in the `certificates` bucket. Owners and managers of the
 * certificate's organization only. Files are removed here, with the server key, because the bucket
 * lets no dashboard user list or delete objects itself (that would reach every organization).
 */
export async function DELETE(
  request: NextRequest,
  ctx: RouteContext<"/api/certificates/[certificateId]">,
) {
  const user = await requireUser(request);
  if (!user.ok) return user.response;

  const parsed = z.uuid().safeParse((await ctx.params).certificateId);
  if (!parsed.success) return NextResponse.json({ error: "Invalid certificate" }, { status: 400 });
  const id = parsed.data;

  const admin = getSupabaseAdmin();
  const { data: row, error: readError } = await admin
    .from("certificates")
    .select(`tenant_id, ${FILE_COLUMNS}`)
    .eq("id", id)
    .maybeSingle();
  if (readError) {
    console.error("[api/certificates] read failed:", readError.message);
    return NextResponse.json({ error: "Failed to delete certificate" }, { status: 500 });
  }
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const access = await checkTenantAccess(user.ctx, row.tenant_id, ["owner", "manager"]);
  if (!access.ok) return access.response;

  const { error } = await admin.from("certificates").delete().eq("id", id);
  if (error) {
    console.error("[api/certificates] delete failed:", error.message);
    return NextResponse.json({ error: "Failed to delete certificate" }, { status: 500 });
  }

  // Files go after the row, so a failed removal never leaves a certificate without its picture.
  const paths = storagePathsOf([
    row.certificate_image_url,
    row.certificate_thumbnail_url,
    row.score_image_url,
    row.score_thumbnail_url,
    row.pdf_url,
  ]);
  if (paths.length > 0) {
    const removal = await admin.storage.from("certificates").remove(paths);
    if (removal.error)
      console.error("[api/certificates] file cleanup failed:", removal.error.message);
  }
  return NextResponse.json({ ok: true });
}
