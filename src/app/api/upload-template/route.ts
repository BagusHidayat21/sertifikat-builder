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
    const formData = await request.formData();
    const file = formData.get("file");
    const fileName = formData.get("fileName");

    if (!(file instanceof File) || typeof fileName !== "string") {
      return NextResponse.json(
        { success: false, error: "No file or filename provided." },
        { status: 400 },
      );
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ success: false, error: "File too large." }, { status: 413 });
    }

    const templateDir = path.join(process.cwd(), "public", "template");
    const filePath = IMAGE_EXT.test(fileName) ? safeJoin(templateDir, fileName) : null;
    if (!filePath) {
      return NextResponse.json({ success: false, error: "Invalid file name." }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    await mkdir(templateDir, { recursive: true });
    await writeFile(filePath, buffer);

    return NextResponse.json({ success: true, url: `/template/${fileName}` });
  } catch (error: unknown) {
    console.error("Error uploading file locally:", error);
    return NextResponse.json({ success: false, error: "Upload failed." }, { status: 500 });
  }
}
