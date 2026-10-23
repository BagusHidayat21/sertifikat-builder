import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { checkTenantAccess, getSupabaseAdmin, requireUser } from '@/lib/auth/server-auth';

const bodySchema = z.object({
  name: z.string().trim().min(1).max(200),
  category: z.string().trim().min(1).max(100),
  orientation: z.string().trim().min(1).max(50),
  tenant_id: z.string().min(1),
  image_path: z.string().max(1024).nullish(),
  preview_image_path: z.string().max(1024).nullish(),
  certificate_image_url: z.string().max(2048).nullish(),
  score_image_url: z.string().max(2048).nullish(),
  is_dual_template: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  const user = await requireUser(request);
  if (!user.ok) return user.response;

  try {
    const json = await request.json().catch(() => null);
    const parsed = bodySchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Missing or invalid fields: name, category, orientation and tenant_id are required' },
        { status: 400 }
      );
    }
    const body = parsed.data;

    const auth = await checkTenantAccess(user.ctx, body.tenant_id);
    if (!auth.ok) return auth.response;

    const insertData: Record<string, unknown> = {
      name: body.name,
      category: body.category,
      orientation: body.orientation,
      tenant_id: body.tenant_id,
    };
    if (body.image_path) insertData.image_path = body.image_path;
    if (body.preview_image_path) insertData.preview_image_path = body.preview_image_path;
    if (body.certificate_image_url) insertData.certificate_image_url = body.certificate_image_url;
    if (body.score_image_url) insertData.score_image_url = body.score_image_url;
    if (typeof body.is_dual_template === 'boolean') insertData.is_dual_template = body.is_dual_template;

    const supabase = getSupabaseAdmin();
    let { data, error } = await supabase
      .from('templates')
      .insert([insertData])
      .select()
      .single();

    if (error) {
      // Backward compatibility: retry without preview_image_path if column doesn't exist
      const columnMissing = typeof error.message === 'string' && error.message.includes('preview_image_path');
      if (columnMissing && body.preview_image_path) {
        delete insertData.preview_image_path;
        ({ data, error } = await supabase
          .from('templates')
          .insert([insertData])
          .select()
          .single());
      }

      if (error) {
        console.error('API: template insert error:', error);
        return NextResponse.json({ error: 'Failed to create template' }, { status: 500 });
      }
    }

    if (!data || !data.id) {
      console.error('API: template was not created - no data returned from database');
      return NextResponse.json({ error: 'Template was not created' }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      message: 'Template created successfully',
      data,
    });
  } catch (error) {
    console.error('API: template creation failed:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
