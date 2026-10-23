# Database (Supabase self-hosted)

Database memakai Supabase **self-hosted** (Postgres + Auth + Storage + PostgREST). Tidak ada Supabase CLI atau tracking migrasi otomatis. Semua SQL dijalankan **manual** lewat SQL Editor Studio.

Aturan menulis query & RLS: `.claude/rules/supabase-and-database.md`. Kebijakan keamanan: [SECURITY.md](SECURITY.md).

---

## 1. Masalah saat ini

- **Skema dasar tidak ada di repo.** Tabel `certificates`, `templates`, `members`, `users`, `tenants`, `tenant_members`, dan `tenant_invites` dibuat langsung di Studio. `migrations/` hanya berisi perubahan tambahan 001–008.
- Nomor `006` dan `008` masing-masing dipakai oleh 2 file.
- `008_minimal_profile_columns.sql` memakai `CREATE TRIGGER IF NOT EXISTS`, yang **tidak valid** di Postgres. Kemungkinan file itu gagal sebagian saat dijalankan.
- Kolom `email_whitelist.subscription` dipakai kode tetapi tidak ada di migrasi mana pun.
- Tidak tercatat migrasi mana yang sudah diterapkan di production.

## 2. Langkah perbaikan (sekali, oleh maintainer)

1. **Backup penuh**:
   ```bash
   pg_dump "$DB_URL" -Fc -f certify_$(date +%F).dump
   ```
   Simpan backup **di luar repo**.
2. **Baseline skema ke repo**:
   ```bash
   pg_dump "$DB_URL" --schema-only --schema=public --no-owner --no-privileges -f migrations/000_baseline_schema.sql
   ```
   Lalu jalankan juga `pg_dump --schema-only --schema=storage --table=storage.buckets`, plus policy storage (`select * from pg_policies where schemaname='storage'`) ke file `migrations/000_baseline_storage_policies.sql`.
   - Periksa kedua file: tidak boleh ada data atau secret di dalamnya.
3. **Isi tabel riwayat** di bawah dengan migrasi yang sudah diterapkan di production. Cara mengeceknya: lihat apakah kolom/tabel dari tiap migrasi ada di baseline.

## 3. Riwayat penerapan migrasi

| File | Isi | Diterapkan di production? | Tanggal | Oleh |
|---|---|---|---|---|
| `000_baseline_schema.sql` | Snapshot skema (bukan untuk dijalankan ulang) | — (snapshot) | | |
| `001_add_public_certificate_link.sql` | `public_id`, `is_public`, policy publik | ? | | |
| `002_add_dual_template_fields.sql` | Dual template (sertifikat + nilai) | ? | | |
| `003_create_scores_table.sql` | Tabel `scores` | ? | | |
| `004_add_score_image_to_certificates.sql` | `certificates.score_image_url` | ? | | |
| `005_add_layout_config_to_templates.sql` | `templates.layout_config` | ? | | |
| `006_add_status_to_templates.sql` | `templates.status` draft/ready | ? | | |
| `006_add_thumbnail_fields.sql` | Kolom thumbnail template | ? | | |
| `007_add_username_gender_to_users.sql` | `users.username`, `gender` | ? | | |
| `008_create_email_whitelist_table.sql` | Tabel `email_whitelist` | ? | | |
| `008_minimal_profile_columns.sql` | Kolom profil (sintaks trigger tidak valid) | ? | | |
| `009_security_rls_hardening.sql` | Hardening RLS (lihat SECURITY_REMEDIATION_PLAN Fase 7). File sudah ada, **belum dijalankan**; jalankan `scripts/sql/audit-rls.sql` dulu | Belum | | |

Setiap kali menjalankan migrasi, **perbarui tabel ini dalam MR yang sama**.

## 4. Menulis migrasi baru

```sql
-- migrations/010_add_xxx.sql
-- Tujuan: <satu kalimat>
-- Bergantung pada: 009

begin;

alter table public.certificates add column if not exists foo text;
create index if not exists idx_certificates_foo on public.certificates(foo);

commit;

-- ROLLBACK
-- begin;
-- drop index if exists idx_certificates_foo;
-- alter table public.certificates drop column if exists foo;
-- commit;
```

Aturan:
- Nomor unik, berurutan, 3 digit. Nama `snake_case` yang menjelaskan isi.
- Idempotent: `if not exists`, `create or replace`, dan `drop … if exists` sebelum `create policy` / `create trigger`.
- Bungkus dengan `begin; … commit;` agar gagal total, bukan sebagian.
- Wajib ada blok `-- ROLLBACK`.
- Jangan mengubah file migrasi yang sudah diterapkan. Buat file baru.
- Tabel baru: langsung `enable row level security` + policy di file yang sama.

## 5. Prosedur menjalankan migrasi

1. Backup (`pg_dump -Fc`).
2. Jalankan di **staging / salinan lokal** dulu, bila ada.
3. Jalankan di production lewat SQL Editor, satu file atau satu blok.
4. Uji aplikasi: login, buka `/cek/<no>` saat logout, generate 1 sertifikat, dan edit template.
5. Catat di tabel riwayat (§3).
6. Jika gagal: jalankan blok `-- ROLLBACK`, atau restore dari backup.

## 6. Menguji RLS

Uji tiap policy dengan 3 identitas: **anon**, **user tenant A**, dan **user tenant B**.

Dari SQL Editor (meniru user tertentu):
```sql
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"<uuid user B>","email":"b@contoh.com","role":"authenticated"}';
select count(*) from certificates where tenant_id = '<tenant A>';   -- harus 0 (kecuali is_public)
update certificates set name = name where tenant_id = '<tenant A>'; -- harus 0 baris
rollback;
```

Untuk anon:
```sql
begin; set local role anon;
select email from members limit 1;  -- harus error: permission denied for column email
rollback;
```

## 7. Peta tabel & kepemilikan

| Tabel | Kunci tenant | Dibaca publik? | Ditulis oleh |
|---|---|---|---|
| `tenants` | `id`, `owner_user_id` | Tidak | Owner (client) |
| `tenant_members` | `tenant_id`, `user_id` | Tidak | Server (`/api/tenants/invites/accept`) / owner tenant |
| `tenant_invites` | `tenant_id` | Tidak (lookup token lewat server) | Owner/manager tenant |
| `templates` | `tenant_id` | Ya (gambar template di halaman verifikasi) | Anggota tenant |
| `members` | `tenant_id` | Hanya `id, name, organization` | Anggota tenant |
| `certificates` | `tenant_id` | Ya, jika `is_public = true` | Anggota tenant |
| `scores` | via `template_id` | Ya, jika `is_public = true` | Anggota tenant |
| `email_whitelist` | `email` | Tidak | User sendiri (kolom non-privileged) / service role |
| `users` | `id` = `auth.users.id` | Tidak | Server (`/api/users/upsert`) |
