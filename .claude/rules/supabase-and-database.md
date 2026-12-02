---
paths:
  - "migrations/**/*.sql"
  - "scripts/**/*.sql"
  - "src/lib/supabase/**/*.ts"
  - "src/features/**/queries.ts"
  - "src/features/**/mutations.ts"
  - "src/features/**/service.ts"
---

# Aturan Supabase & Database

## Dua jenis client — jangan tertukar

| Client | Lokasi | Key | Boleh dipakai di |
|---|---|---|---|
| `supabaseClient` | `@/lib/supabase/client` | anon + session browser | Komponen/hook client. Dibatasi RLS |
| `createPublicServerClient()` | `@/lib/supabase/server` | anon, tanpa session | Server Component / DAL `features/*/server.ts`. Dibatasi RLS (sebagai `anon`) |
| `getSupabaseAdmin()` | `@/lib/auth/server-auth` | service role (bypass RLS) | **Hanya** `src/app/api/**` dan `scripts/**` |

- Query dari client **bergantung penuh pada RLS**. Jangan menulis query client yang hanya aman "karena UI menyembunyikan tombolnya".
- Query publik (halaman `/cek`, `/search`, `/certificate`) tidak boleh `select('*')` pada tabel berisi data pribadi. Sebutkan kolomnya (contoh: `members(id, name, organization)`).
- Selalu filter `tenant_id` untuk data tenant, walaupun RLS sudah membatasi (defense in depth + performa).

## Migrasi

- File baru: `migrations/NNN_deskripsi_snake_case.sql`. Nomor melanjutkan yang terakhir; jangan pakai nomor yang sudah ada (`006` dan `008` sudah ganda).
- Harus idempotent (`if not exists`, `drop policy if exists`, `create or replace`).
- Wajib ada bagian `-- ROLLBACK` di akhir file (dalam komentar).
- Eksekutor/Claude **tidak menjalankan SQL** ke database. User menjalankannya di SQL Editor setelah backup.
- Postgres tidak mendukung `CREATE TRIGGER IF NOT EXISTS`. Pakai `drop trigger if exists …; create trigger …`.

## RLS

- Setiap tabel di schema `public` wajib `enable row level security`.
- Policy selalu menyebut role: `to authenticated` / `to anon`.
- Pakai `(select auth.uid())`, bukan `auth.uid()` langsung, supaya dievaluasi sekali per query.
- Cek keanggotaan tenant lewat fungsi `public.is_tenant_member(tenant_id)` (lihat `migrations/009_*`). Jangan menyalin subquery di banyak policy.
- Index kolom yang dipakai policy (`tenant_id`, `user_id`).
- Role/izin global ada di `profiles` (kunci = ID akun `auth.users`, bukan email). Kolom privileged (`role`, `subscription`, `is_active`) hanya boleh diubah service role. Ini dijaga **dengan grant**: `authenticated` hanya punya `SELECT` (baris sendiri) pada `profiles`, tanpa `INSERT/UPDATE/DELETE`. Jangan menambah grant tulis ke tabel itu.
- `raw_user_meta_data` dikirim client saat signUp: jangan pernah dipakai untuk role atau izin.
- Tulis `GRANT` eksplisit untuk setiap tabel/fungsi baru (Supabase baru tidak lagi memberi izin otomatis; tanpa grant request gagal dengan `42501`).
- **Trigger/fungsi yang memeriksa siapa pemanggilnya harus `SECURITY INVOKER`.** Pada `SECURITY DEFINER`, `current_user` adalah pemilik fungsi (postgres), sehingga pemeriksaan `current_user in ('postgres', ...)` selalu lolos. Bug ini sudah pernah terjadi.
- Setiap aturan RLS/trigger baru diuji dengan **upaya serangan sungguhan** lewat REST (token user biasa, token tenant lain, anon), bukan hanya dibaca. Alatnya: `TEST_EMAIL=… TEST_PASSWORD=… npm run test:rls` ([scripts/dev/test-rls.sh](../../scripts/dev/test-rls.sh)); tambahkan pemeriksaan baru di sana.

## Storage bucket

Semua bucket publik untuk dibaca lewat URL (tanpa daftar file). Tulis: `templates` dan `tenants` hanya user dashboard, `certificates` hanya lewat API (service role), `profile` semua user login. Lihat `migrations/010_storage_buckets.sql`. Nama file baru memakai `generateXIDFilename()` dari `@/lib/utils/generate-xid`, bukan input user.
