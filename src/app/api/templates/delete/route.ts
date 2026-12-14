import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkTenantAccess, getSupabaseAdmin, requireUser } from "@/lib/auth/server-auth";
import {
  TEMPLATE_STORAGE_COLUMNS,
  cleanupUnusedTemplateFiles,
  collectTemplateStoragePaths,
  type TemplateStorageRow,
} from "@/lib/supabase/storage-cleanup";

const bodySchema = z.object({ templateId: z.string().min(1) });

export async function DELETE(request: NextRequest) {
  const user = await requireUser(request);
  if (!user.ok) return user.response;

  try {
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Template ID is required" }, { status: 400 });
    }
    const { templateId } = parsed.data;
    const supabase = getSupabaseAdmin();

    // Authorize against the tenant that owns the stored template.
    const { data: existing } = await supabase
      .from("templates")
      .select(`tenant_id, ${TEMPLATE_STORAGE_COLUMNS}`)
      .eq("id", templateId)
      .maybeSingle();
    if (!existing) {
      return NextResponse.json({ error: "Template not found" }, { status: 404 });
    }
    const auth = await checkTenantAccess(user.ctx, existing.tenant_id);
    if (!auth.ok) return auth.response;

    const { data: deleteData, error } = await supabase
      .from("templates")
      .delete()
      .eq("id", templateId)
      .select();

    if (error) {
      console.error("API: template delete error:", error);
      return NextResponse.json({ error: "Failed to delete template" }, { status: 500 });
    }
    if (!deleteData || deleteData.length === 0) {
      return NextResponse.json({ error: "Template not found" }, { status: 404 });
    }

    const candidatePaths = collectTemplateStoragePaths(existing as TemplateStorageRow);
    if (candidatePaths.length > 0) {
      const cleanup = await cleanupUnusedTemplateFiles(supabase, candidatePaths);
      if (cleanup.error) {
        console.error("API: deleted template asset cleanup failed:", cleanup.error);
      }
    }

    return NextResponse.json({
      success: true,
      message: "Template deleted successfully",
      deletedData: deleteData,
    });
  } catch (error) {
    console.error("API: template deletion failed:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
