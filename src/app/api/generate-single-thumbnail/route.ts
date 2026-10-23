import { NextResponse } from "next/server";
import { writeFile, mkdir, access } from "fs/promises";
import path from "path";
import sharp from "sharp";
import { checkTenantAccess, getSupabaseAdmin, requireUser } from "@/lib/auth/server-auth";
import { safeJoin } from "@/lib/security/safe-path";

export const runtime = "nodejs";

const MAX_BYTES = 15 * 1024 * 1024;
const TEMPLATE_DIR = path.join(process.cwd(), "public", "template");
const THUMBNAIL_DIR = path.join(TEMPLATE_DIR, "thumbnails");

export async function POST(request: Request) {
  const user = await requireUser(request);
  if (!user.ok) return user.response;

  try {
    const body = await request.json().catch(() => null);
    const templateId: unknown = body?.templateId;

    if (typeof templateId !== "string" || !templateId) {
      return NextResponse.json(
        {
          success: false,
          error: "Template ID is required",
        },
        { status: 400 },
      );
    }

    const supabase = getSupabaseAdmin();

    const { data: template, error } = await supabase
      .from("templates")
      .select("id, name, tenant_id, image_path, certificate_image_url, thumbnail_path")
      .eq("id", templateId)
      .single();

    if (error || !template) {
      return NextResponse.json(
        {
          success: false,
          error: "Template not found",
        },
        { status: 404 },
      );
    }

    // Authorize against the tenant that owns the stored template.
    const auth = await checkTenantAccess(user.ctx, template.tenant_id);
    if (!auth.ok) return auth.response;

    // Skip if already has thumbnail
    if (template.thumbnail_path) {
      return NextResponse.json({
        success: true,
        message: "Template already has thumbnail",
        thumbnailUrl: template.thumbnail_path,
      });
    }

    const imageUrl = template.certificate_image_url || template.image_path;
    if (!imageUrl) {
      return NextResponse.json(
        {
          success: false,
          error: "No image found for template",
        },
        { status: 400 },
      );
    }

    const thumbnailUrl = await generateThumbnailFromUrl(imageUrl, template.id, "main");

    if (!thumbnailUrl) {
      return NextResponse.json(
        {
          success: false,
          error: "Failed to generate thumbnail",
        },
        { status: 500 },
      );
    }

    const { error: updateError } = await supabase
      .from("templates")
      .update({ thumbnail_path: thumbnailUrl })
      .eq("id", templateId);

    if (updateError) {
      console.error(`Error updating template ${templateId}:`, updateError);
      return NextResponse.json(
        {
          success: false,
          error: "Failed to update database",
        },
        { status: 500 },
      );
    }

    return NextResponse.json({
      success: true,
      templateId,
      templateName: template.name,
      thumbnailUrl,
      message: "Thumbnail generated successfully",
    });
  } catch (error) {
    console.error("Error in single thumbnail generation:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Thumbnail generation failed",
      },
      { status: 500 },
    );
  }
}

/** Only the Supabase origin may be fetched; this URL comes from a DB row a tenant member can edit. */
function isAllowedRemoteImage(imageUrl: string): boolean {
  try {
    const supabaseOrigin = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").origin;
    return new URL(imageUrl).origin === supabaseOrigin;
  } catch {
    return false;
  }
}

async function saveThumbnail(
  input: string | Buffer,
  templateId: string,
  type: string,
): Promise<string | null> {
  const thumbnailBuffer = await sharp(input)
    .resize(320, 240, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer();

  const thumbnailFileName = `${templateId}_${type}_thumb_320x240.webp`;
  const thumbnailPath = safeJoin(THUMBNAIL_DIR, thumbnailFileName);
  if (!thumbnailPath) return null;

  await mkdir(THUMBNAIL_DIR, { recursive: true });
  await writeFile(thumbnailPath, thumbnailBuffer);
  return `/template/thumbnails/${thumbnailFileName}`;
}

async function generateThumbnailFromUrl(
  imageUrl: string,
  templateId: string,
  type: string,
): Promise<string | null> {
  try {
    // Local files: only direct children of public/template
    if (imageUrl.startsWith("/template/")) {
      const localPath = safeJoin(TEMPLATE_DIR, imageUrl.slice("/template/".length));
      if (!localPath) return null;
      try {
        await access(localPath);
      } catch {
        console.warn(`File not found: ${localPath}`);
        return null;
      }
      return await saveThumbnail(localPath, templateId, type);
    }

    // External URLs (Supabase storage only)
    if (imageUrl.startsWith("http")) {
      if (!isAllowedRemoteImage(imageUrl)) {
        console.warn(`Refusing to fetch image from disallowed origin: ${imageUrl}`);
        return null;
      }
      const response = await fetch(imageUrl, {
        redirect: "error",
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) {
        console.warn(`Failed to fetch image: ${imageUrl}`);
        return null;
      }
      const buffer = Buffer.from(await response.arrayBuffer());
      if (buffer.length > MAX_BYTES) return null;
      return await saveThumbnail(buffer, templateId, type);
    }

    return null;
  } catch (error) {
    console.error(`Error generating thumbnail for ${imageUrl}:`, error);
    return null;
  }
}
