---
name: db-migration
description: Write a new Certify database migration (migrations/NNN_*.sql) for self-hosted Supabase — next free number, idempotent DDL, RLS policies with explicit roles and grants, a ROLLBACK section, RLS attack tests, and DATABASE.md updates. Use for any schema, policy, trigger, function, grant or storage bucket change. Never executes SQL against the database.
---

# /db-migration — migrasi database

Wajib dibaca: `.claude/rules/supabase-and-database.md` dan `docs/DATABASE.md` §4–6.

**Agen tidak menjalankan SQL ke database** (baik lewat MCP `apply_migration`/`execute_sql` maupun skrip). Agen menulis file; maintainer menjalankannya di SQL Editor setelah backup. MCP hanya boleh dipakai untuk **membaca** skema/kebijakan sebagai referensi.

## 1. Nomor

```bash
ls migrations | grep -E '^[0-9]{3}_' | sort | tail -3
```

Ambil nomor berikutnya (`NNN` tiga digit). Nomor 006 dan 008 sudah ganda; jangan menambah duplikat.

## 2. Isi file `migrations/NNN_deskripsi_snake_case.sql`

```sql
-- NNN_deskripsi: <apa & mengapa, 1-3 baris>
-- Jalankan per blok di SQL Editor setelah backup. Idempotent.

begin;

create table if not exists public.things (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists things_tenant_id_idx on public.things (tenant_id);

alter table public.things enable row level security;

drop policy if exists things_select_member on public.things;
create policy things_select_member on public.things
  for select to authenticated
  using (public.is_tenant_member(tenant_id));

grant select on public.things to authenticated;

commit;

-- ROLLBACK
-- begin;
-- drop table if exists public.things;
-- commit;
```

Aturan:
- Idempotent: `if not exists`, `drop … if exists` lalu `create`, `create or replace function`.
- Policy selalu `to authenticated` / `to anon`; `(select auth.uid())`; keanggotaan via `public.is_tenant_member()`.
- `GRANT` eksplisit untuk setiap tabel/fungsi baru (tanpa grant → error `42501`).
- Fungsi/trigger yang memeriksa pemanggil → `security invoker`.
- Jangan pernah memberi grant tulis pada `profiles` ke `authenticated`.
- Index kolom yang dipakai policy.

## 3. Uji serangan

Tambah pemeriksaan ke `scripts/dev/test-rls.sh` untuk anon, user tenant A, dan user tenant B. Maintainer menjalankannya setelah migrasi diterapkan: `TEST_EMAIL=… TEST_PASSWORD=… npm run test:rls`.

## 4. Docs & kode

- `docs/DATABASE.md`: baris baru di §3 (riwayat, status "belum diterapkan") dan §7 (peta tabel) bila ada tabel baru.
- Tipe di `features/<x>/types.ts`; kolom select di `selects.ts`.
- Kode yang bergantung pada migrasi di-merge **setelah** migrasi dijalankan. Tulis urutannya di deskripsi MR.
