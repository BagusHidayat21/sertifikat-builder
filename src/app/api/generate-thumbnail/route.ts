import { NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import sharp from "sharp";
import { DASHBOARD_ROLES } from "@/features/auth/roles";
import { requireRole } from "@/lib/auth/server-auth";
import { IMAGE_EXT, safeJoin } from "@/lib/security/safe-path";

export const runtime = "nodejs";

const MAX_BYTES = 15 * 1024 * 1024;
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

export async function POST(request: Request) {
  const auth = await requireRole(request, DASHBOARD_ROLES);
  if (!auth.ok) return auth.response;

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const fileName = formData.get("fileName");
    const width = clamp(parseInt(String(formData.get("width"))) || 320, 16, 2000);
    const height = clamp(parseInt(String(formData.get("height"))) || 240, 16, 2000);
    const quality = clamp(parseInt(String(formData.get("quality"))) || 80, 1, 100);

    if (!(file instanceof File) || typeof fileName !== "string") {
      return NextResponse.json(
        { success: false, error: "No file or filename provided." },
        { status: 400 },
      );
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ success: false, error: "File too large." }, { status: 413 });
    }

    const originalDir = path.join(process.cwd(), "public", "template");
    const thumbnailDir = path.join(originalDir, "thumbnails");
    const originalPath = IMAGE_EXT.test(fileName) ? safeJoin(originalDir, fileName) : null;
    if (!originalPath) {
      return NextResponse.json({ success: false, error: "Invalid file name." }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    const thumbnailBuffer = await sharp(buffer)
      .resize(width, height, { fit: "inside", withoutEnlargement: true })
      .webp({ quality })
      .toBuffer();

    const baseName = path.basename(fileName, path.extname(fileName));
    const thumbnailFileName = `${baseName}_thumb_${width}x${height}.webp`;
    const thumbnailPath = safeJoin(thumbnailDir, thumbnailFileName);
    if (!thumbnailPath) {
      return NextResponse.json({ success: false, error: "Invalid file name." }, { status: 400 });
    }

    await mkdir(thumbnailDir, { recursive: true });
    await writeFile(thumbnailPath, thumbnailBuffer);
    await writeFile(originalPath, buffer);

    return NextResponse.json({
      success: true,
      originalUrl: `/template/${fileName}`,
      thumbnailUrl: `/template/thumbnails/${thumbnailFileName}`,
      originalSize: buffer.length,
      thumbnailSize: thumbnailBuffer.length,
      compressionRatio: Math.round((1 - thumbnailBuffer.length / buffer.length) * 100),
    });
  } catch (error: unknown) {
    console.error("Error generating thumbnail:", error);
    return NextResponse.json(
      { success: false, error: "Thumbnail generation failed." },
      { status: 500 },
    );
  }
}
