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
| `supabaseClient` | `@/lib/supabase/client` | anon | Komponen/hook client. Dibatasi RLS |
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
- Index kolom yang dipakai policy (`tenant_id`, `user_id`, `email`).
- Kolom privileged (`email_whitelist.role`, `subscription`, `is_active`) hanya boleh diubah oleh service role. Ini dijaga oleh trigger.

## Storage bucket

`templates` (publik baca), `certificates` (tulis hanya lewat API), `profile` (pemilik folder), `tenants` (anggota tenant). Nama file baru memakai `generateXIDFilename()` dari `@/lib/utils/generate-xid`, bukan input user.
