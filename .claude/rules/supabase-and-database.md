---
paths:
  - "supabase/**"
  - "scripts/**/*.sql"
  - "src/features/**/server.ts"
  - "src/features/**/server-queries.ts"
  - "src/features/**/actions.ts"
  - "src/features/**/actions/*.ts"
  - "src/lib/supabase/**/*.ts"
  - "src/features/**/queries.ts"
  - "src/features/**/mutations.ts"
  - "src/features/**/service.ts"
  - "src/features/**/render-data.ts"
  - "src/features/**/print-overlay.ts"
---

# Aturan Supabase & Database

## Jenis client — jangan tertukar

| Client                        | Lokasi                   | Key                       | Boleh dipakai di                                                              |
| ----------------------------- | ------------------------ | ------------------------- | ----------------------------------------------------------------------------- |
| `supabaseClient`              | `@/lib/supabase/client`  | anon + session browser    | Komponen/hook client (`queries.ts`/`mutations.ts`). Dibatasi RLS              |
| `createPublicServerClient()`  | `@/lib/supabase/server`  | anon, tanpa session       | Server Component / DAL publik. Dibatasi RLS (sebagai `anon`)                  |
| `createSessionServerClient()` | `@/lib/supabase/server`  | anon + session cookies    | Server Component / DAL / Server Actions (ADR 0007). Dibatasi RLS (`authenticated`) |
| `getSupabaseAdmin()`          | `@/lib/auth/server-auth` | service role (bypass RLS) | **Hanya** `src/app/api/**` dan `scripts/**`                                   |

- Query dari client maupun session server **bergantung penuh pada RLS**. Jangan menulis query yang hanya aman "karena UI menyembunyikan tombolnya".
- Query publik (halaman `/verify`, `/search`, `/c`) tidak boleh `select('*')` pada tabel berisi data pribadi. Sebutkan kolomnya (contoh: `members(id, name, organization)`).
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
- Cek keanggotaan tenant lewat `private.is_tenant_member(tenant_id [, array['owner','manager']])` atau `private.is_active_tenant_member(tenant_id [, array['owner','manager']])` untuk policy tulis yang wajib menolak tenant non-aktif/suspended. Jangan menyalin subquery di banyak policy.
- Role/izin global ada di `profiles` (kunci = ID akun `auth.users`, bukan email). Kolom privileged (`role`, `subscription`, `is_active`) hanya boleh diubah service role. Ini dijaga **dengan grant**: `authenticated` hanya punya `SELECT` (baris sendiri) pada `profiles`. Jangan menambah grant tulis ke tabel itu.
- `raw_user_meta_data` dikirim client saat signUp: jangan pernah dipakai untuk role atau izin.
- **Trigger/fungsi yang memeriksa siapa pemanggilnya harus `SECURITY INVOKER`.** Pada `SECURITY DEFINER`, `current_user` adalah pemilik fungsi (postgres), sehingga pemeriksaan `current_user in ('postgres', ...)` selalu lolos. Bug ini sudah pernah terjadi.
- Selain pgTAP, uji black-box lewat REST dengan token sungguhan: `pnpm test:rls` ([scripts/dev/test-rls.sh](../../scripts/dev/test-rls.sh)) terhadap stack lokal atau project uji.

## Storage bucket (M2 hardening)

Semua bucket publik untuk dibaca lewat URL (tanpa daftar file). Akses `storage.objects` untuk `authenticated` diisolasi per owner/tenant:

- `profile`: SELECT/DELETE via `private.can_access_profile_storage(name)`; INSERT/UPDATE via `private.can_write_profile_storage(name)` (wajib prefix `{auth.uid()}/...`).
- `tenants`: SELECT/DELETE via `private.can_access_tenant_storage(name)` (memanggil `private.is_active_tenant_member`); INSERT/UPDATE via `private.can_write_tenant_storage(name)` (wajib prefix `{tenant_id}/...` + tenant aktif).
- `templates`: `for all` via `private.can_access_tenant_storage(name)`.
- `certificates`: tulis hanya lewat API (service role); DELETE oleh member tenant via `private.can_access_tenant_storage(name)`.

Lihat `supabase/migrations/*_storage.sql`, `*_m2_rbac_storage_audit.sql`, dan `*_m2_security_hardening.sql`. Nama file baru memakai `generateXIDFilename()` dari `@/lib/utils/generate-xid`, bukan input user.

## Performa & Anti N+1

Dilarang menjalankan query DB di dalam loop, double-fetch baris yang sama, atau membiarkan pemotongan 1.000 baris PostgREST terabaikan. Tabel lengkap pola perbaikan & chunking (Single Source of Truth): [`.claude/skills/supabase-perf/SKILL.md`](../skills/supabase-perf/SKILL.md) (`/supabase-perf`).
