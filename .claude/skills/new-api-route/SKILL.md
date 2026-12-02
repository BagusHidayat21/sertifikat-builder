---
name: new-api-route
description: Scaffold or review a Certify API route handler (src/app/api/**/route.ts) with the mandatory order — auth guard first, zod validation, object-level tenant authorization, minimal response, generic errors. Use when adding or changing any route.ts, endpoint, or webhook in this repo.
---

# /new-api-route — route handler yang aman

Wajib dibaca: `.claude/rules/api-routes.md` dan `docs/SECURITY.md`. Contoh lengkap: `src/app/api/templates/update/route.ts`.

## Template

```ts
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireUser, checkTenantAccess, getSupabaseAdmin } from "@/lib/auth/server-auth";

const BodySchema = z.object({
  templateId: z.string().min(1).max(64),
  name: z.string().trim().min(1).max(200),
});

export async function POST(request: NextRequest) {
  // 1. Auth — baris pertama.
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;

  // 2. Validasi input.
  const parsed = BodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  // 3. Otorisasi objek: tenant_id dari DB, bukan dari client.
  const admin = getSupabaseAdmin();
  const { data: tpl } = await admin.from("templates").select("tenant_id").eq("id", parsed.data.templateId).maybeSingle();
  if (!tpl) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const access = await checkTenantAccess(auth.ctx, tpl.tenant_id);
  if (!access.ok) return access.response;

  // 4. Kerjakan, 5. respons minimal.
  const { error } = await admin.from("templates").update({ name: parsed.data.name }).eq("id", parsed.data.templateId);
  if (error) {
    console.error("templates/update failed", error);
    return NextResponse.json({ error: "Failed to update template" }, { status: 500 });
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
| Objek ber-ID (template, sertifikat) | `requireUser` → ambil `tenant_id` dari DB → `checkTenantAccess` |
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
