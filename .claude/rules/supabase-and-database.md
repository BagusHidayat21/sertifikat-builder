---
paths:
  - "supabase/**"
  - "scripts/**/*.sql"
  - "src/features/**/server.ts"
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

## Migrasi (Supabase CLI, folder `supabase/`)

- Skema hanya berubah lewat migrasi di `supabase/migrations/`. File baru **dibuat dengan** `pnpm db:new <nama_snake_case>`; jangan membuat atau mengganti nama file migrasi dengan tangan.
- **Maju saja**: jangan mengubah migrasi yang sudah ada (mungkin sudah diterapkan di server). Perbaikan = migrasi baru.
- Tanpa `begin;`/`commit;` (CLI membungkus tiap file dalam transaksi) dan tanpa `if not exists` (riwayat menjamin sekali jalan).
- Setiap migrasi diuji lokal: `pnpm db:reset && pnpm db:test && pnpm db:lint`. Aturan RLS baru wajib punya test pgTAP di `supabase/tests/database/` yang mencoba menembusnya.
- **Agen tidak menerapkan apa pun ke server** (tidak `db push`, `migration repair`, `db query` tulis, atau MCP `apply_migration`/`execute_sql` yang menulis). Stack lokal boleh di-reset bebas. Server hanya dibaca (MCP / `--read-only`). Penerapan oleh maintainer sesuai [docs/DATABASE.md §5](../../docs/DATABASE.md#5-menerapkan-ke-server).
- Postgres tidak mendukung `CREATE TRIGGER IF NOT EXISTS`.

## Konvensi skema

- Tabel baru di `public`: primary key, `enable row level security`, `GRANT` eksplisit, policy, `comment on table`, index untuk setiap foreign key dan kolom yang dipakai policy.
- **Tidak ada izin otomatis**: default privileges sudah dicabut. Tanpa `GRANT`, request gagal `42501`. `anon` hanya diberi akses di migrasi "public access" (semua akses publik terkumpul di sana).
- Fungsi internal (helper RLS, trigger) di schema `private` (tidak terekspos API). Hanya RPC yang memang dipanggil client yang ada di `public`. Setiap fungsi: `revoke all … from public` lalu `grant execute` ke role yang perlu.
- `SECURITY DEFINER` selalu `set search_path = ''` dan memakai nama lengkap (`public.tabel`).
- Penamaan:
  - policy `<tabel>_<operasi>_<siapa>`;
  - index `<tabel>_<kolom>_idx` / unik `_key`;
  - trigger `<tabel>_set_updated_at`.

## RLS

- Setiap tabel di schema `public` wajib `enable row level security`.
- Policy selalu menyebut role: `to authenticated` / `to anon`.
- Pakai `(select auth.uid())`, bukan `auth.uid()` langsung, supaya dievaluasi sekali per query.
- Cek keanggotaan tenant lewat `private.is_tenant_member(tenant_id [, array['owner','manager']])`. Jangan menyalin subquery di banyak policy.
- Role/izin global ada di `profiles` (kunci = ID akun `auth.users`, bukan email). Kolom privileged (`role`, `subscription`, `is_active`) hanya boleh diubah service role. Ini dijaga **dengan grant**: `authenticated` hanya punya `SELECT` (baris sendiri) pada `profiles`. Jangan menambah grant tulis ke tabel itu.
- `raw_user_meta_data` dikirim client saat signUp: jangan pernah dipakai untuk role atau izin.
- **Trigger/fungsi yang memeriksa siapa pemanggilnya harus `SECURITY INVOKER`.** Pada `SECURITY DEFINER`, `current_user` adalah pemilik fungsi (postgres), sehingga pemeriksaan `current_user in ('postgres', ...)` selalu lolos. Bug ini sudah pernah terjadi.
- Selain pgTAP, uji black-box lewat REST dengan token sungguhan: `pnpm test:rls` ([scripts/dev/test-rls.sh](../../scripts/dev/test-rls.sh)) terhadap stack lokal atau project uji.

## Storage bucket

Semua bucket publik untuk dibaca lewat URL (tanpa daftar file). Tulis: `templates` dan `tenants` hanya user dashboard, `certificates` hanya lewat API (service role), `profile` semua user login. Lihat `supabase/migrations/*_storage.sql`. Nama file baru memakai `generateXIDFilename()` dari `@/lib/utils/generate-xid`, bukan input user.
