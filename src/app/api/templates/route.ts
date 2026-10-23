import { NextRequest, NextResponse } from 'next/server';
import { DASHBOARD_ROLES } from '@/features/auth/roles';
import { requireRole } from '@/lib/auth/server-auth';
import { getTemplates } from '@/lib/supabase/templates';

export async function GET(request: NextRequest) {
  const auth = await requireRole(request, DASHBOARD_ROLES);
  if (!auth.ok) return auth.response;

  try {
    const templates = await getTemplates();
    return NextResponse.json(templates);
  } catch (error) {
    console.error('Error fetching templates:', error);
    return NextResponse.json(
      { error: 'Failed to fetch templates' },
      { status: 500 }
    );
  }
}
