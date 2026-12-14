import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkTenantAccess, getSupabaseAdmin, requireUser } from "@/lib/auth/server-auth";
import {
  TEMPLATE_STORAGE_COLUMNS,
  cleanupUnusedTemplateFiles,
  collectTemplateStoragePaths,
  type TemplateStorageRow,
} from "@/lib/supabase/storage-cleanup";

const bodySchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(200),
  category: z.string().trim().min(1).max(100),
  orientation: z.string().trim().min(1).max(50),
  image_path: z.string().max(1024).nullish(),
  preview_image_path: z.string().max(1024).nullish(),
  certificate_image_url: z.string().max(2048).optional(),
  score_image_url: z.string().max(2048).optional(),
  is_dual_template: z.boolean().optional(),
  status: z.enum(["ready", "draft"]).nullish(),
});

export async function PUT(request: NextRequest) {
  const user = await requireUser(request);
  if (!user.ok) return user.response;

  try {
    const json = await request.json().catch(() => null);
    const parsed = bodySchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Missing or invalid fields: id, name, category and orientation are required" },
        { status: 400 },
      );
    }
    const body = parsed.data;
    const supabase = getSupabaseAdmin();

    // Authorize against the tenant that owns the stored template, not anything the client sends.
    const { data: existing } = await supabase
      .from("templates")
      .select(`tenant_id, ${TEMPLATE_STORAGE_COLUMNS}`)
      .eq("id", body.id)
      .maybeSingle();
    if (!existing) {
      return NextResponse.json({ error: "Template not found" }, { status: 404 });
    }
    const auth = await checkTenantAccess(user.ctx, existing.tenant_id);
    if (!auth.ok) return auth.response;

    async function cleanupReplacedTemplateAssets(updatedRow: TemplateStorageRow) {
      const nextPaths = new Set(collectTemplateStoragePaths(updatedRow));
      const replaced = collectTemplateStoragePaths(existing as TemplateStorageRow).filter(
        (p) => !nextPaths.has(p),
      );
      if (replaced.length === 0) return;
      const cleanup = await cleanupUnusedTemplateFiles(supabase, replaced);
      if (cleanup.error) {
        console.error("API: old template asset cleanup failed:", cleanup.error);
      }
    }

    const updateData: Record<string, unknown> = {
      name: body.name,
      category: body.category,
      orientation: body.orientation,
    };
    if (body.image_path) updateData.image_path = body.image_path;
    if (body.preview_image_path) updateData.preview_image_path = body.preview_image_path;
    if (typeof body.certificate_image_url === "string")
      updateData.certificate_image_url = body.certificate_image_url;
    if (typeof body.score_image_url === "string") updateData.score_image_url = body.score_image_url;
    if (typeof body.is_dual_template === "boolean")
      updateData.is_dual_template = body.is_dual_template;
    if (body.status) updateData.status = body.status;

    const runUpdate = () =>
      supabase.from("templates").update(updateData).eq("id", body.id).select("*").single();

    let { data, error } = await runUpdate();

    if (error) {
      const message = typeof error.message === "string" ? error.message : "";

      // Backward compatibility: retry without preview_image_path if column doesn't exist
      if (message.includes("preview_image_path") && body.preview_image_path) {
        delete updateData.preview_image_path;
        ({ data, error } = await runUpdate());
      }

      // Backward compatibility: retry without status if that column is missing
      if (
        error &&
        updateData.status &&
        (message.includes("status") ||
          message.includes("column") ||
          message.includes("does not exist"))
      ) {
        delete updateData.status;
        ({ data, error } = await runUpdate());
        if (!error && data) {
          await cleanupReplacedTemplateAssets(data as TemplateStorageRow);
          return NextResponse.json({
            success: true,
            message: "Template updated successfully (status column not found)",
            data,
            warning: "Status column does not exist in database.",
          });
        }
      }

      if (error) {
        console.error("API: template update error:", error);
        return NextResponse.json({ error: "Failed to update template" }, { status: 500 });
      }
    }

    if (!data || !data.id) {
      console.error("API: template was not updated - no data returned from database");
      return NextResponse.json({ error: "Template was not updated" }, { status: 500 });
    }

    // The status column may not be echoed back on older schemas; make sure the client sees it.
    if (updateData.status && !data.status) {
      data.status = updateData.status as string;
    }

    await cleanupReplacedTemplateAssets(data as TemplateStorageRow);

    return NextResponse.json({
      success: true,
      message: "Template updated successfully",
      data,
    });
  } catch (error) {
    console.error("API: template update failed:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
