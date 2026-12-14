import { NextResponse } from "next/server";
import { getSupabaseAdmin, internalOnly } from "@/lib/auth/server-auth";
import { generateAndStoreTemplateThumbnail } from "@/lib/render/template-thumbnail";
import { mapInChunks } from "@/lib/utils/chunk";

export const runtime = "nodejs";

const THUMBNAIL_CONCURRENCY = 5;

function needsStorageThumbnail(value: string | null | undefined): boolean {
  return !value || value.startsWith("/template/");
}

export async function POST(request: Request) {
  const denied = internalOnly(request);
  if (denied) return denied;

  try {
    const supabase = getSupabaseAdmin();

    // Get templates missing persisted Storage thumbnails (null or legacy local /template/ paths).
    const { data: templates, error } = await supabase
      .from("templates")
      .select(
        "id, name, image_path, preview_image_path, certificate_image_url, score_image_url, thumbnail_path, preview_thumbnail_path, certificate_thumbnail_path",
      )
      .or(
        "thumbnail_path.is.null,thumbnail_path.like./template/%,preview_thumbnail_path.is.null,preview_thumbnail_path.like./template/%,certificate_thumbnail_path.is.null,certificate_thumbnail_path.like./template/%",
      );

    if (error) {
      console.error("Error fetching templates:", error);
      return NextResponse.json(
        { success: false, error: "Failed to fetch templates" },
        { status: 500 },
      );
    }

    const list = templates ?? [];
    let processed = 0;
    let errors = 0;

    const results = await mapInChunks(list, 1, THUMBNAIL_CONCURRENCY, async ([template]) => {
      try {
        const [mainThumb, certThumb, previewThumb] = await Promise.all([
          template.image_path && needsStorageThumbnail(template.thumbnail_path)
            ? generateAndStoreTemplateThumbnail(supabase, template.image_path, template.id, "main")
            : Promise.resolve(null),
          template.certificate_image_url &&
          needsStorageThumbnail(template.certificate_thumbnail_path)
            ? generateAndStoreTemplateThumbnail(
                supabase,
                template.certificate_image_url,
                template.id,
                "certificate",
              )
            : Promise.resolve(null),
          template.preview_image_path && needsStorageThumbnail(template.preview_thumbnail_path)
            ? generateAndStoreTemplateThumbnail(
                supabase,
                template.preview_image_path,
                template.id,
                "preview",
              )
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
    console.error("Error in thumbnail regeneration:", error);
    return NextResponse.json(
      { success: false, error: "Thumbnail regeneration failed" },
      { status: 500 },
    );
  }
}
