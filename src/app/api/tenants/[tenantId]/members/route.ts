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

    // Resolve each member's email from auth (bounded by tenant size; listUsers() only returns page 1).
    const userIds = [...new Set(membersData.map((m) => m.user_id as string).filter(Boolean))];
    const authUsers = await Promise.all(
      userIds.map(async (id) => {
        const { data } = await supabaseAdmin.auth.admin.getUserById(id);
        return { id, email: data?.user?.email ?? null };
      }),
    );
    const emailByUserId = new Map<string, string>();
    authUsers.forEach((u) => {
      if (u.email) emailByUserId.set(u.id, u.email);
    });

    const emails = Array.from(emailByUserId.values());
    if (emails.length === 0) {
      return NextResponse.json({ members: membersData.map((m) => ({ ...m, user: null })) });
    }

    const { data: profilesData, error: profilesError } = await supabaseAdmin
      .from("email_whitelist")
      .select("id, email, full_name, username, gender, avatar_url")
      .in("email", emails);
    if (profilesError) {
      console.error("[API] Failed to fetch profiles:", profilesError);
      // Continue with email-only data
    }

    const members = membersData.map((member) => {
      const email = emailByUserId.get(member.user_id as string);
      if (!email) return { ...member, user: null };
      const profile = profilesData?.find((p) => p.email === email);
      return {
        ...member,
        user: {
          id: member.user_id,
          email,
          full_name: profile?.full_name ?? null,
          username: profile?.username ?? null,
          avatar_url: profile?.avatar_url ?? null,
        },
      };
    });

    return NextResponse.json({ members });
  } catch (error) {
    console.error("[API] tenant members error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
