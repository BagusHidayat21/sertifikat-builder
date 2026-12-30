import { NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin, requireTenantAccess } from "@/lib/auth/server-auth";
import { hasValidMagicBytes } from "@/lib/security/magic-bytes";
import { checkRateLimit } from "@/lib/security/rate-limit";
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

    const rl = checkRateLimit(`upload:${tenantId}`, 120, 60_000);
    if (!rl.ok) {
      return NextResponse.json(
        { success: false, error: "Too many upload requests. Please retry shortly." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
      );
    }

    const fileName = safeStoragePath(rawFileName);
    if (!fileName || !ALLOWED_EXT.test(fileName)) {
      return NextResponse.json({ success: false, error: "Invalid file name." }, { status: 400 });
    }

    const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
    // The bucket is public: verify real binary signatures so HTML/scripts cannot masquerade as assets.
    if (!hasValidMagicBytes(buffer, ext)) {
      return NextResponse.json({ success: false, error: "Invalid file content." }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    // Confine every uploaded object inside `{tenantId}/...` to structurally prevent cross-tenant overwrites.
    const objectPath = fileName.startsWith(`${tenantId}/`) ? fileName : `${tenantId}/${fileName}`;

    const { error } = await supabase.storage.from(BUCKET).upload(objectPath, buffer, {
      cacheControl: "3600",
      upsert: true,
      contentType: CONTENT_TYPES[ext] ?? "image/png",
    });

    if (error) {
      console.error("Storage upload error:", error);
      return NextResponse.json({ success: false, error: "Upload failed." }, { status: 500 });
    }

    const { data: urlData } = supabase.storage.from(BUCKET).getPublicUrl(objectPath);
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
