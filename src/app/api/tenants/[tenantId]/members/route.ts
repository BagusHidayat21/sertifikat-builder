import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin, requireTenantAccess } from "@/lib/auth/server-auth";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ tenantId: string }> },
) {
  try {
    const { tenantId } = await params;

    // Only members of this tenant may list its members.
    const auth = await requireTenantAccess(request, tenantId);
    if (!auth.ok) return auth.response;

    const supabaseAdmin = getSupabaseAdmin();

    const { data: membersData, error: membersError } = await supabaseAdmin
      .from("tenant_members")
      .select("*")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: true });

    if (membersError) {
      console.error("[API] Failed to fetch tenant members:", membersError);
      return NextResponse.json({ error: "Failed to fetch tenant members" }, { status: 500 });
    }

    if (!membersData || membersData.length === 0) {
      return NextResponse.json({ members: [] });
    }

    // Profiles are keyed by account id, the same id as tenant_members.user_id (one query, no per-user auth calls).
    const userIds = [...new Set(membersData.map((m) => m.user_id as string).filter(Boolean))];
    const { data: profilesData, error: profilesError } = await supabaseAdmin
      .from("profiles")
      .select("id, email, full_name, username, avatar_url")
      .in("id", userIds);
    if (profilesError) {
      console.error("[API] Failed to fetch profiles:", profilesError);
    }
    const profileById = new Map((profilesData ?? []).map((p) => [p.id as string, p]));

    const members = membersData.map((member) => {
      const profile = profileById.get(member.user_id as string);
      if (!profile) return { ...member, user: null };
      return {
        ...member,
        user: {
          id: member.user_id,
          email: profile.email,
          full_name: profile.full_name ?? null,
          username: profile.username ?? null,
          avatar_url: profile.avatar_url ?? null,
        },
      };
    });

    return NextResponse.json({ members });
  } catch (error) {
    console.error("[API] tenant members error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
