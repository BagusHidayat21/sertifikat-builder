import { NextResponse } from "next/server";
import { getSupabaseAdmin, internalOnly } from "@/lib/auth/server-auth";
import { mapInChunks } from "@/lib/utils/chunk";
import { writeFile, mkdir, access } from "fs/promises";
import path from "path";
import sharp from "sharp";

export const runtime = "nodejs";

const THUMBNAIL_CONCURRENCY = 5;
const THUMBNAIL_DIR = path.join(process.cwd(), "public", "template", "thumbnails");

export async function POST(request: Request) {
  const denied = internalOnly(request);
  if (denied) return denied;

  try {
    const supabase = getSupabaseAdmin();

    // Get all templates that don't have thumbnails yet
    const { data: templates, error } = await supabase
      .from("templates")
      .select(
        "id, name, image_path, preview_image_path, certificate_image_url, score_image_url, thumbnail_path, preview_thumbnail_path",
      )
      .or("thumbnail_path.is.null,preview_thumbnail_path.is.null");

    if (error) {
      console.error("❌ Error fetching templates:", error);
      return NextResponse.json(
        {
          success: false,
          error: "Failed to fetch templates",
        },
        { status: 500 },
      );
    }

    const list = templates ?? [];
    await mkdir(THUMBNAIL_DIR, { recursive: true });

    let processed = 0;
    let errors = 0;

    const results = await mapInChunks(list, 1, THUMBNAIL_CONCURRENCY, async ([template]) => {
      try {
        const [mainThumb, certThumb, previewThumb] = await Promise.all([
          template.image_path && !template.thumbnail_path
            ? generateThumbnailFromUrl(template.image_path, template.id, "main")
            : Promise.resolve(null),
          template.certificate_image_url && !template.thumbnail_path
            ? generateThumbnailFromUrl(template.certificate_image_url, template.id, "certificate")
            : Promise.resolve(null),
          template.preview_image_path && !template.preview_thumbnail_path
            ? generateThumbnailFromUrl(template.preview_image_path, template.id, "preview")
            : Promise.resolve(null),
        ]);

        const updates: Record<string, string> = {};
        if (mainThumb) updates.thumbnail_path = mainThumb;
        if (certThumb) updates.certificate_thumbnail_path = certThumb;
        if (previewThumb) updates.preview_thumbnail_path = previewThumb;

        if (Object.keys(updates).length > 0) {
          const { error: updateError } = await supabase
            .from("templates")
            .update(updates)
            .eq("id", template.id);

          if (updateError) {
            console.error(`Error updating template ${template.id}:`, updateError);
            errors++;
            return {
              id: template.id,
              name: template.name,
              thumbnails_created: Object.keys(updates),
              error: "Database update failed",
              success: false,
            };
          }
          processed++;
        }

        return {
          id: template.id,
          name: template.name,
          thumbnails_created: Object.keys(updates),
          success: Object.keys(updates).length > 0,
        };
      } catch (templateError) {
        console.error(`Error processing template ${template.id}:`, templateError);
        errors++;
        return {
          id: template.id,
          name: template.name,
          error: templateError instanceof Error ? templateError.message : "Unknown error",
          success: false,
        };
      }
    });

    return NextResponse.json({
      success: true,
      processed,
      errors,
      total: list.length,
      results,
    });
  } catch (error) {
    console.error("💥 Error in thumbnail regeneration:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Thumbnail regeneration failed",
      },
      { status: 500 },
    );
  }
}

async function generateThumbnailFromUrl(
  imageUrl: string,
  templateId: string,
  type: string,
): Promise<string | null> {
  try {
    // Handle local files
    if (imageUrl.startsWith("/template/")) {
      const localPath = path.join(process.cwd(), "public", imageUrl);

      // Check if file exists
      try {
        await access(localPath);
      } catch {
        console.warn(`⚠️ File not found: ${localPath}`);
        return null;
      }

      // Generate thumbnail
      const thumbnailBuffer = await sharp(localPath)
        .resize(320, 240, {
          fit: "inside",
          withoutEnlargement: true,
        })
        .webp({ quality: 80 })
        .toBuffer();

      // Save thumbnail
      const thumbnailFileName = `${templateId}_${type}_thumb_320x240.webp`;
      const thumbnailPath = path.join(THUMBNAIL_DIR, thumbnailFileName);
      await writeFile(thumbnailPath, thumbnailBuffer);

      return `/template/thumbnails/${thumbnailFileName}`;
    }

    // Handle external URLs (Supabase storage, etc.)
    if (imageUrl.startsWith("http")) {
      try {
        const response = await fetch(imageUrl, { signal: AbortSignal.timeout(15_000) });
        if (!response.ok) {
          console.warn(`⚠️ Failed to fetch image: ${imageUrl}`);
          return null;
        }

        const buffer = Buffer.from(await response.arrayBuffer());

        // Generate thumbnail
        const thumbnailBuffer = await sharp(buffer)
          .resize(320, 240, {
            fit: "inside",
            withoutEnlargement: true,
          })
          .webp({ quality: 80 })
          .toBuffer();

        // Save thumbnail
        const thumbnailFileName = `${templateId}_${type}_thumb_320x240.webp`;
        const thumbnailPath = path.join(THUMBNAIL_DIR, thumbnailFileName);
        await writeFile(thumbnailPath, thumbnailBuffer);

        return `/template/thumbnails/${thumbnailFileName}`;
      } catch (fetchError) {
        console.error(`❌ Error processing external URL ${imageUrl}:`, fetchError);
        return null;
      }
    }

    return null;
  } catch (error) {
    console.error(`❌ Error generating thumbnail for ${imageUrl}:`, error);
    return null;
  }
}
