import { NextResponse } from "next/server";
import { checkTenantAccess, getSupabaseAdmin, requireUser } from "@/lib/auth/server-auth";
import { generateAndStoreTemplateThumbnail } from "@/lib/render/template-thumbnail";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const user = await requireUser(request);
  if (!user.ok) return user.response;

  try {
    const body = await request.json().catch(() => null);
    const templateId: unknown = body?.templateId;

    if (typeof templateId !== "string" || !templateId) {
      return NextResponse.json(
        { success: false, error: "Template ID is required" },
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
      return NextResponse.json({ success: false, error: "Template not found" }, { status: 404 });
    }

    // Authorize against the tenant that owns the stored template.
    const auth = await checkTenantAccess(user.ctx, template.tenant_id);
    if (!auth.ok) return auth.response;

    // Skip if already has a persisted Storage thumbnail
    if (template.thumbnail_path && !template.thumbnail_path.startsWith("/template/")) {
      return NextResponse.json({
        success: true,
        message: "Template already has thumbnail",
        thumbnailUrl: template.thumbnail_path,
      });
    }

    const imageUrl = template.certificate_image_url || template.image_path;
    if (!imageUrl) {
      return NextResponse.json(
        { success: false, error: "No image found for template" },
        { status: 400 },
      );
    }

    const thumbnailUrl = await generateAndStoreTemplateThumbnail(
      supabase,
      imageUrl,
      template.id,
      "main",
    );

    if (!thumbnailUrl) {
      return NextResponse.json(
        { success: false, error: "Failed to generate thumbnail" },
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
        { success: false, error: "Failed to update database" },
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
      { success: false, error: "Thumbnail generation failed" },
      { status: 500 },
    );
  }
}
