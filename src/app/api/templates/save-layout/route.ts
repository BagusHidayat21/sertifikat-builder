import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkTenantAccess, getSupabaseAdmin, requireUser } from "@/lib/auth/server-auth";

const bodySchema = z.object({
  templateId: z.string().min(1),
  layoutConfig: z.record(z.string(), z.unknown()),
});

/**
 * API Route: Save template layout configuration
 * POST /api/templates/save-layout
 */
export async function POST(request: NextRequest) {
  const user = await requireUser(request);
  if (!user.ok) return user.response;

  try {
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Missing required fields: templateId and layoutConfig" },
        { status: 400 },
      );
    }
    const { templateId, layoutConfig } = parsed.data;
    const supabase = getSupabaseAdmin();

    // Authorize against the tenant that owns the stored template.
    const { data: existing } = await supabase
      .from("templates")
      .select("tenant_id")
      .eq("id", templateId)
      .maybeSingle();
    if (!existing) {
      return NextResponse.json({ success: false, error: "Template not found" }, { status: 404 });
    }
    const auth = await checkTenantAccess(user.ctx, existing.tenant_id);
    if (!auth.ok) return auth.response;

    const { data, error } = await supabase
      .from("templates")
      .update({
        layout_config: layoutConfig,
        layout_config_updated_at: new Date().toISOString(),
        layout_config_updated_by: auth.ctx.user.id,
        is_layout_configured: true,
      })
      .eq("id", templateId)
      .select()
      .single();

    if (error) {
      console.error("API: failed to save layout:", error);
      return NextResponse.json({ success: false, error: "Failed to save layout" }, { status: 500 });
    }

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error("API: save layout error:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}
