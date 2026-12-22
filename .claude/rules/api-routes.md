---
paths:
  - "src/app/api/**/*.ts"
---

# Aturan API Route (`src/app/api/**/route.ts`)

Setiap `route.ts` bisa dipanggil siapa saja di internet dengan `curl`. Proteksi halaman di UI tidak melindunginya. Detail model ancaman & checklist keamanan: `docs/SECURITY.md`.

## Urutan wajib di setiap handler

1. **Auth**: baris pertama memanggil salah satu helper dari `@/lib/auth/server-auth`:
   - `requireUser(req)`: cukup login.
   - `requireRole(req, DASHBOARD_ROLES)`: owner/manager/staff global.
   - `requireTenantAccess(req, tenantId)`: wajib untuk data milik tenant (template, sertifikat, member).
   - `internalOnly(req)`: route maintenance lintas tenant (dipanggil oleh `scripts/` dengan header `x-internal-secret`).
   - Route publik: tulis `// PUBLIC: <alasan>` di atas handler.
   ```ts
   const auth = await requireTenantAccess(request, template.tenant_id);
   if (!auth.ok) return auth.response;
   ```
2. **Validasi input** dengan `zod` (`schema.safeParse(body)`). Jika gagal, kembalikan 400. Batasi panjang string dan ukuran file (maks 15 MB).
3. **Otorisasi objek**: jika request menyebut ID (certificateId, templateId, slug), panggil `requireUser` **dulu** (agar yang belum login tidak bisa mengintip keberadaan objek), ambil `tenant_id` objek itu dari DB, lalu cek dengan `checkTenantAccess(user.ctx, tenantId)`. Jangan percaya `tenant_id` yang dikirim client untuk objek yang sudah ada. Pola lengkap: `src/app/api/certificates/[certificateId]/route.ts` dan `src/app/api/tenants/invites/send-email/route.ts`.
4. **Akses data** via `getSupabaseAdmin()`. Jangan `createClient(url, key)` baru di route. Jangan pernah fallback ke anon key.
5. **Respons minimal**: kembalikan hanya field yang dibutuhkan UI. Error ke client cukup pesan umum, sedangkan detailnya di `console.error`.

## Larangan

- Identitas (`email`, `user_id`, `role`) dari body/query untuk menentukan "siapa saya". Selalu pakai `auth.ctx`.
- `path.join(dir, userInput)`. Pakai `safeJoin` / `safeStoragePath` dari `@/lib/security/safe-path`.
- `fetch(userUrl)` tanpa allowlist host + `redirect: "error"`.
- `bucket` storage dari input user. Hardcode bucket di route.
- Menyisipkan input user ke HTML/email tanpa `escapeHtml`. Header email wajib lewat `stripCrlf`.
- Membuat route debug/test baru. Jika terpaksa: `internalOnly` + 404 di production.

## Konvensi

- Next.js 16 Route Handlers berjalan di Node.js secara default — tidak perlu `export const runtime = "nodejs"`.
- Nama folder route memakai kebab-case dan kata benda (`/api/certificates/[certificateId]`, `/api/tenants/invites/send-email`). Operasi ditentukan oleh method HTTP, bukan nama URL baru.
- Hindari query DB serial di dalam loop: pakai pola batch/chunk di `.claude/skills/supabase-perf/SKILL.md` (`/supabase-perf`).
- Setelah mengubah route, uji minimal: tanpa token → 401, user tanpa akses → 403, user sah → 2xx.
