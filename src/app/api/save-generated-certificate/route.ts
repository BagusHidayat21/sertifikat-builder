import { NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { DASHBOARD_ROLES } from "@/features/auth/roles";
import { requireRole } from "@/lib/auth/server-auth";
import { IMAGE_EXT, safeJoin } from "@/lib/security/safe-path";

const MAX_BYTES = 15 * 1024 * 1024;

export async function POST(request: Request) {
  const auth = await requireRole(request, DASHBOARD_ROLES);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json().catch(() => null);
    const imageData: unknown = body?.imageData;
    const fileName: unknown = body?.fileName;

    if (typeof imageData !== "string" || typeof fileName !== "string") {
      return NextResponse.json(
        { success: false, error: "No image data or filename provided." },
        { status: 400 },
      );
    }

    // Remove data URL prefix if present
    const base64Data = imageData.replace(/^data:image\/png;base64,/, "");
    const buffer = Buffer.from(base64Data, "base64");
    if (buffer.length > MAX_BYTES) {
      return NextResponse.json({ success: false, error: "File too large." }, { status: 413 });
    }

    // Ensure the generate directory exists
    const uploadDir = path.join(process.cwd(), "public", "generate");
    const filePath = IMAGE_EXT.test(fileName) ? safeJoin(uploadDir, fileName) : null;
    if (!filePath) {
      return NextResponse.json({ success: false, error: "Invalid file name." }, { status: 400 });
    }
    await mkdir(uploadDir, { recursive: true });
    await writeFile(filePath, buffer);

    return NextResponse.json({
      success: true,
      url: `/generate/${fileName}`,
    });
  } catch (error: unknown) {
    console.error("Error saving generated certificate locally:", error);
    return NextResponse.json({ success: false, error: "Save failed." }, { status: 500 });
  }
}
