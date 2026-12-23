---
name: db-migration
description: Write and test a new Certify database migration with the Supabase CLI (supabase/migrations) — create the file with `pnpm db:new`, follow the schema conventions (RLS, explicit grants, private helpers, naming), add pgTAP attack tests, verify on the local stack with db:reset/db:test/db:lint, and update docs and types. Use for any schema, policy, trigger, function, grant or storage bucket change. Never applies anything to a hosted/self-hosted server.
---

# /db-migration — migrasi database

Wajib dibaca: `.claude/rules/supabase-and-database.md` dan `docs/DATABASE.md` §3–4. Untuk perintah CLI yang belum pasti, jalankan `pnpm exec supabase skill display migrations` (panduan resmi sesuai versi CLI terpasang) atau `pnpm exec supabase <cmd> --help`.

**Batas agen:**
- Stack lokal boleh di-reset dan diuji bebas.
- Server (production atau project uji) **tidak pernah** diubah: tidak `db push`, tidak `migration repair`, tidak `db query` tanpa `--read-only`, tidak MCP `apply_migration` atau `execute_sql` yang menulis.
- Membaca skema server boleh, untuk referensi.
- Maintainer yang menerapkan, mengikuti `docs/DATABASE.md` §5.

## 0. Stack lokal hidup

Pastikan Node.js >=24 tersedia di `PATH`, lalu cek stack lokal:

```bash
pnpm db:status || pnpm db:start     # butuh Docker; jangan restart berulang kalau gagal, baca errornya
```

## 1. Buat file

```bash
pnpm db:new <nama_snake_case> < /dev/null   # stdin kosong: tanpa itu CLI menunggu SQL dari stdin
```

Jangan membuat atau mengganti nama file migrasi dengan tangan. Jangan mengubah migrasi yang sudah ada, karena bisa jadi sudah diterapkan di server. Perbaikan selalu lewat file baru.

## 2. Tulis SQL

Kerangka tabel milik tenant:

```sql
-- <tabel>: <apa & mengapa, 1-2 baris>

create table public.things (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null references public.tenants (id) on delete cascade,
  name       text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.things is '<satu kalimat>';

create index things_tenant_id_idx on public.things (tenant_id);

create trigger things_set_updated_at
  before update on public.things
  for each row execute function private.set_updated_at();

alter table public.things enable row level security;

grant select, insert, update, delete on public.things to authenticated, service_role;

create policy things_all_tenant_member on public.things
  for all to authenticated
  using (private.is_tenant_member(tenant_id))
  with check (private.is_tenant_member(tenant_id));
```

Checklist:
- Tanpa `begin`/`commit` dan tanpa `if not exists`.
- Tabel baru:
  - primary key, RLS, `GRANT` eksplisit (default privileges sudah dicabut, jadi tanpa grant hasilnya `42501`);
  - policy dengan `to <role>`, `comment on table`;
  - index untuk setiap foreign key dan kolom yang dipakai policy.
- `auth.uid()` ditulis `(select auth.uid())`. Keanggotaan dicek lewat `private.is_tenant_member(...)`, atau `private.is_active_tenant_member(uuid, text[])` untuk policy tulis yang wajib menolak tenant non-aktif/suspended.
- Fungsi baru:
  - helper/trigger di `private`, RPC client di `public`;
  - `set search_path = ''` dan nama lengkap;
  - `revoke all … from public` lalu `grant execute` seperlunya;
  - fungsi yang memeriksa pemanggil wajib `security invoker`.
- Akses `anon` baru hanya lewat migrasi "public access" yang eksplisit.
- Jangan pernah memberi grant tulis pada `profiles` ke `authenticated`.
- Drop/rename kolom yang masih dipakai kode: dua langkah (kode dulu, migrasi di rilis berikutnya).

## 3. Test pgTAP yang mencoba menembus

Tambahkan ke `supabase/tests/database/` (file baru `NN_<topik>.test.sql` atau perluas yang ada). Polanya:

```sql
begin;
create extension if not exists pgtap with schema extensions;
select plan(2);
-- setup sebagai postgres: auth.users → profile otomatis; tenants → owner member otomatis
select set_config('request.jwt.claims', '{"sub":"<uuid>","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$insert into public.things (tenant_id, name) values ('<tenant lain>', 'x')$$,
  '42501', null, 'cannot write into another tenant');
reset role;
select * from finish();
rollback;
```

Uji minimal tiga identitas: anon, user tenant A, user tenant B. Untuk perubahan izin, perbarui juga ekspektasi di `00_conventions.test.sql`.

## 4. Verifikasi lokal

```bash
pnpm db:reset          # migrasi + seed dari nol; gagal → perbaiki file, ulangi
pnpm db:test           # semua pgTAP lolos
pnpm db:lint           # tanpa error
pnpm exec supabase db advisors   # tanpa temuan baru
```

Bila menyentuh akses lewat API, jalankan juga `pnpm test:rls` terhadap stack lokal (perintahnya ada di header `scripts/dev/test-rls.sh`).

## 5. Docs dan kode

- `docs/DATABASE.md`:
  - §1 (daftar file) bila menambah migrasi penting;
  - §3 (tabel dan akses) bila ada tabel atau akses baru;
  - §7 bila ada file test baru.
- Tipe di `features/<x>/types.ts`; kolom select di `selects.ts`.
- Deskripsi MR: urutan penerapan (migrasi sebelum atau sesudah deploy kode) dan perintah `db push --dry-run` untuk maintainer.
