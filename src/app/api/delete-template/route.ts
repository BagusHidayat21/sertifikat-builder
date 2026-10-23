import { NextResponse } from "next/server";
import { unlink } from "fs/promises";
import path from "path";
import { DASHBOARD_ROLES } from "@/features/auth/roles";
import { requireRole } from "@/lib/auth/server-auth";
import { safeJoin } from "@/lib/security/safe-path";

export async function DELETE(request: Request) {
  const auth = await requireRole(request, DASHBOARD_ROLES);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json().catch(() => null);
    const fileName: unknown = body?.fileName;

    if (typeof fileName !== "string" || !fileName) {
      return NextResponse.json({ success: false, error: "No filename provided." }, { status: 400 });
    }

    const filePath = safeJoin(path.join(process.cwd(), "public", "template"), fileName);
    if (!filePath) {
      return NextResponse.json({ success: false, error: "Invalid file path." }, { status: 400 });
    }

    try {
      await unlink(filePath);
      return NextResponse.json({
        success: true,
        message: `File ${fileName} deleted successfully.`,
      });
    } catch (unlinkError: unknown) {
      if ((unlinkError as { code?: string })?.code === "ENOENT") {
        return NextResponse.json({
          success: true,
          message: `File ${fileName} was already deleted.`,
        });
      }
      throw unlinkError;
    }
  } catch (error: unknown) {
    console.error("Error deleting file locally:", error);
    return NextResponse.json({ success: false, error: "Delete failed." }, { status: 500 });
  }
}
