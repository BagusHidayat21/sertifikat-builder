---
name: new-api-route
description: Scaffold or review a Certify API route handler (src/app/api/**/route.ts) with the mandatory order — auth guard first, zod validation, object-level tenant authorization, minimal response, generic errors. Use when adding or changing any route.ts, endpoint, or webhook in this repo.
---

# /new-api-route — route handler yang aman

Wajib dibaca: `.claude/rules/api-routes.md` dan `docs/SECURITY.md`. Contoh lengkap yang aktif:
- `src/app/api/certificates/[certificateId]/route.ts`
- `src/app/api/tenants/invites/send-email/route.ts`

Next.js 16 Route Handlers berjalan di Node.js secara default — tidak perlu `export const runtime = "nodejs"`.

## Template

```ts
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { checkTenantAccess, getSupabaseAdmin, requireUser } from "@/lib/auth/server-auth";

const BodySchema = z.object({
  name: z.string().trim().min(1).max(200),
});

export async function PATCH(
  request: NextRequest,
  ctx: RouteContext<"/api/things/[id]">,
) {
  // 1. Auth — baris pertama.
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;

  // 2. Validasi input & param URL.
  const id = z.uuid().safeParse((await ctx.params).id);
  const parsed = BodySchema.safeParse(await request.json().catch(() => null));
  if (!id.success || !parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  // 3. Otorisasi objek: tenant_id dari DB, bukan dari client.
  const admin = getSupabaseAdmin();
  const { data: row } = await admin
    .from("things")
    .select("tenant_id")
    .eq("id", id.data)
    .maybeSingle();
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const access = await checkTenantAccess(auth.ctx, row.tenant_id, ["owner", "manager"]);
  if (!access.ok) return access.response;

  // 4. Kerjakan, 5. respons minimal.
  const { error } = await admin
    .from("things")
    .update({ name: parsed.data.name })
    .eq("id", id.data)
    .eq("tenant_id", row.tenant_id);
  if (error) {
    console.error("[api/things] update failed:", error.message);
    return NextResponse.json({ error: "Failed to update item" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
```

Sesuaikan nama helper dengan yang benar-benar diekspor `src/lib/auth/server-auth.ts` (baca file itu dulu).

## Pilih guard

| Endpoint | Guard |
|---|---|
| Cukup login (profil sendiri) | `requireUser` |
| Data milik tenant, `tenantId` di URL | `requireTenantAccess(req, tenantId)` |
| Objek ber-ID (sertifikat, template, undangan) | `requireUser` → ambil `tenant_id` dari DB → `checkTenantAccess` |
| Maintenance lintas tenant (dipanggil `scripts/`) | `internalOnly` |
| Benar-benar publik | komentar `// PUBLIC: <alasan>` + rate/size limit + validasi ketat |

## Checklist

- [ ] Identitas dari `auth.ctx`, bukan body/query.
- [ ] Path/nama file → `safeJoin` / `safeStoragePath`. Bucket di-hardcode.
- [ ] URL dari user yang di-`fetch` → allowlist host + `redirect: "error"`.
- [ ] Email: `escapeHtml` untuk isi, `stripCrlf` untuk header.
- [ ] Error ke client umum; detail di `console.error` tanpa token/email.
- [ ] Client memanggil lewat `authFetch`.
- [ ] Logika murni yang bisa dipisah (validasi, transformasi) → fungsi di `lib/` / `service.ts` + `*.test.ts`.
- [ ] Uji: tanpa token → 401, user tenant lain → 403, user sah → 2xx (`/verify` langkah 3).
