import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/auth/server-auth";
import { checkRateLimit, clientIpFromHeaders } from "@/lib/security/rate-limit";
import { IMAGE_EXT, safeStoragePath } from "@/lib/security/safe-path";

// The only bucket this proxy serves. Template images are public per RLS, so no login is needed.
const BUCKET = "templates";

let misconfigLogged = false;

/**
 * `path` may be a plain storage path or a full public URL on our Supabase origin
 * (templates.image_path often stores the full URL). Anything else is rejected.
 */
function resolveStoragePath(raw: string | null): string | null {
  if (!raw) return null;
  if (!/^https?:\/\//i.test(raw)) return safeStoragePath(raw);
  try {
    const url = new URL(raw);
    if (url.origin !== new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").origin) return null;
    const m = url.pathname.match(new RegExp(`^/storage/v1/object/public/${BUCKET}/(.+)$`));
    return m ? safeStoragePath(decodeURIComponent(m[1])) : null;
  } catch {
    return null;
  }
}

/**
 * GET /api/template-image?path=<storage-path>
 *
 * PUBLIC: server-side proxy that streams template images from Supabase storage
 * so private/CORS-restricted setups can serve them to the browser without
 * triggering ERR_BLOCKED_BY_ORB. Limited to the `templates` bucket and image files.
 */
export async function GET(request: NextRequest) {
  const ip = clientIpFromHeaders(request.headers);
  const rl = checkRateLimit(`template-img:${ip}`, 180, 60_000);
  if (!rl.ok) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
    );
  }

  const { searchParams } = request.nextUrl;
  const path = resolveStoragePath(searchParams.get("path"));
  const bucket = searchParams.get("bucket") ?? BUCKET;

  if (!path || !IMAGE_EXT.test(path) || bucket !== BUCKET) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  let admin;
  try {
    admin = getSupabaseAdmin();
  } catch (err) {
    if (!misconfigLogged) {
      misconfigLogged = true;
      console.error(
        `[template-image] ${err instanceof Error ? err.message : err}. Check SUPABASE_SERVICE_ROLE_KEY in .env.local.`,
      );
    }
    return NextResponse.json({ error: "Server misconfigured" }, { status: 503 });
  }
  const { data, error } = await admin.storage.from(BUCKET).download(path);

  if (error || !data) {
    console.error(`[template-image] Storage download failed for "${path}": ${error?.message}`);
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  const arrayBuffer = await data.arrayBuffer();
  const contentType = data.type?.startsWith("image/") ? data.type : "image/jpeg";

  return new NextResponse(arrayBuffer, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
    },
  });
}
