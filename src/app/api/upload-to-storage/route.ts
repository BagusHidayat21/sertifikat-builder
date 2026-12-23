import { NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin, requireTenantAccess } from "@/lib/auth/server-auth";
import { safeStoragePath } from "@/lib/security/safe-path";

// The bucket is fixed by the server; any `bucketName` sent by the client is ignored.
const BUCKET = "certificates";
const MAX_BYTES = 15 * 1024 * 1024;

const CONTENT_TYPES: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  pdf: "application/pdf",
};
const ALLOWED_EXT = /\.(png|jpe?g|webp|pdf)$/i;

const jsonBodySchema = z.object({
  tenantId: z.uuid(),
  imageData: z.string().min(1),
  fileName: z.string().min(1).max(200),
});

export async function POST(request: Request) {
  try {
    // Check if it's FormData (file upload) or JSON (base64 data)
    const requestContentType = request.headers.get("content-type") || "";
    let rawFileName: unknown;
    let tenantId: string | undefined;
    let buffer: Buffer;

    if (requestContentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file");
      rawFileName = formData.get("fileName");
      const parsedTenant = z.uuid().safeParse(formData.get("tenantId"));
      if (!parsedTenant.success) {
        return NextResponse.json({ success: false, error: "Invalid tenant ID." }, { status: 400 });
      }
      tenantId = parsedTenant.data;

      const auth = await requireTenantAccess(request, tenantId);
      if (!auth.ok) return auth.response;

      if (!(file instanceof File) || !rawFileName) {
        return NextResponse.json(
          { success: false, error: "No file or filename provided." },
          { status: 400 },
        );
      }
      if (file.size > MAX_BYTES) {
        return NextResponse.json({ success: false, error: "File too large." }, { status: 413 });
      }
      buffer = Buffer.from(await file.arrayBuffer());
    } else {
      const parsed = jsonBodySchema.safeParse(await request.json().catch(() => null));
      if (!parsed.success) {
        return NextResponse.json(
          { success: false, error: "Invalid upload payload." },
          { status: 400 },
        );
      }
      tenantId = parsed.data.tenantId;
      rawFileName = parsed.data.fileName;

      const auth = await requireTenantAccess(request, tenantId);
      if (!auth.ok) return auth.response;

      const base64Data = parsed.data.imageData.replace(/^data:[\w.+-]+\/[\w.+-]+;base64,/, "");
      buffer = Buffer.from(base64Data, "base64");
      if (buffer.length > MAX_BYTES) {
        return NextResponse.json({ success: false, error: "File too large." }, { status: 413 });
      }
    }

    const fileName = safeStoragePath(rawFileName);
    if (!fileName || !ALLOWED_EXT.test(fileName)) {
      return NextResponse.json({ success: false, error: "Invalid file name." }, { status: 400 });
    }

    const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
    // The bucket is public: a ".pdf" must really be a PDF, not HTML or script under a PDF name.
    if (ext === "pdf" && buffer.subarray(0, 5).toString("latin1") !== "%PDF-") {
      return NextResponse.json({ success: false, error: "Invalid PDF." }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();

    // Prevent cross-tenant overwrites when upserting over an existing certificate asset path.
    const pathColumn =
      ext === "pdf"
        ? "pdf_url"
        : ext === "webp"
          ? fileName.startsWith("preview/")
            ? "score_thumbnail_url"
            : "certificate_thumbnail_url"
          : fileName.includes("_score.")
            ? "score_image_url"
            : "certificate_image_url";
    const { data: ownerRow, error: ownerErr } = await supabase
      .from("certificates")
      .select("tenant_id")
      .like(pathColumn, `%/${fileName}`)
      .limit(1)
      .maybeSingle();
    if (ownerErr) {
      console.error("Storage ownership check error:", ownerErr.message);
      return NextResponse.json({ success: false, error: "Upload failed." }, { status: 500 });
    }
    if (ownerRow && ownerRow.tenant_id !== tenantId) {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
    }

    const { error } = await supabase.storage.from(BUCKET).upload(fileName, buffer, {
      cacheControl: "3600",
      upsert: true,
      contentType: CONTENT_TYPES[ext] ?? "image/png",
    });

    if (error) {
      console.error("Storage upload error:", error);
      return NextResponse.json({ success: false, error: "Upload failed." }, { status: 500 });
    }

    const { data: urlData } = supabase.storage.from(BUCKET).getPublicUrl(fileName);
    if (!urlData?.publicUrl) {
      return NextResponse.json(
        { success: false, error: "Failed to get public URL" },
        { status: 500 },
      );
    }

    return NextResponse.json({ success: true, url: urlData.publicUrl });
  } catch (error: unknown) {
    console.error("Error uploading to storage:", error);
    return NextResponse.json({ success: false, error: "Upload failed." }, { status: 500 });
  }
}
