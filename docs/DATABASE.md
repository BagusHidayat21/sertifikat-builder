# Database (Supabase self-hosted)

Database memakai Supabase **self-hosted** (Postgres + Auth + Storage + PostgREST). Tidak ada Supabase CLI atau tracking migrasi otomatis. Semua SQL dijalankan **manual** lewat SQL Editor Studio.

Akses AI agent ke database (baca skema, jalankan query, cek advisor) lewat MCP: lihat [MCP.md](MCP.md).

Aturan menulis query & RLS: `.claude/rules/supabase-and-database.md`. Kebijakan keamanan: [SECURITY.md](SECURITY.md).

---

## 0. Database baru / project test (fresh install)

**Cara cepat:** tempel seluruh isi [`full_schema.sql`](../migrations/full_schema.sql) ke SQL Editor dan jalankan sekali. Isinya hasil akhir 000 + 009–014 tanpa data (hanya definisi 4 bucket storage), dan berhenti sendiri bila tabel `certificates` sudah ada. Setelah itu lanjut ke `seed-test-owner.sql`. Setiap migrasi baru juga harus dimasukkan ke file ini.

Alternatif, atau untuk database lama: jalankan berurutan di SQL Editor (atau lewat MCP/CLI):

| Urutan | File | Isi |
|---|---|---|
| 1 | [`000_baseline_schema.sql`](../migrations/000_baseline_schema.sql) | Semua tabel (sudah memuat hasil migrasi 001–008, jadi **lewati 001–008**) |
| 2 | [`009_security_rls_hardening.sql`](../migrations/009_security_rls_hardening.sql) | RLS, fungsi bantu, trigger pelindung role. Jalankan **segera** setelah 000 |
| 3 | [`010_storage_buckets.sql`](../migrations/010_storage_buckets.sql) | Bucket `templates`, `certificates`, `profile`, `tenants` + kebijakannya |
| 4 | [`scripts/sql/seed-test-owner.sql`](../scripts/sql/seed-test-owner.sql) | Akun owner + tenant (isi email/password/nama dulu) |
| opsional | [`011_rls_lint_polish.sql`](../migrations/011_rls_lint_polish.sql) | Poles bentuk policy sesuai saran advisor (perilaku sama) |
| 5 | [`012_certificate_numbering.sql`](../migrations/012_certificate_numbering.sql) | Counter nomor sertifikat atomik + index unik `check_number`. Lihat [CERTIFICATE_NUMBERING.md](CERTIFICATE_NUMBERING.md) |
| 6 | [`013_certificate_pdf.sql`](../migrations/013_certificate_pdf.sql) | `certificates.pdf_url` + izin PDF di bucket `templates`/`certificates`. Lihat [CERTIFICATE_PDF.md](CERTIFICATE_PDF.md) |
| 7 | [`014_certificate_render_data.sql`](../migrations/014_certificate_render_data.sql) | Tabel `certificate_render_data` (bahan render sertifikat) agar edit nama/tanggal merender ulang gambar dan PDF. Tabel terpisah dengan RLS khusus anggota tenant, karena `certificates` bisa dibaca publik. Jalankan **sebelum** deploy kode yang memakainya |
| 8 | [`015_profiles_replace_whitelist.sql`](../migrations/015_profiles_replace_whitelist.sql) | Tabel `profiles` (menggantikan `email_whitelist` dan `users`) + trigger pembuat profil di `auth.users`. Hanya untuk database yang sudah menjalankan 000–014; instalasi baru cukup `full_schema.sql` |
| 9 | [`017_tenant_owner_membership.sql`](../migrations/017_tenant_owner_membership.sql) | Trigger: pembuat tenant otomatis menjadi anggota `owner` (UI membaca peran tenant dari `tenant_members`, tanpa baris itu tombol Generate nonaktif) + isi ulang tenant lama. Instalasi baru sudah termasuk di `full_schema.sql` |

Lalu: buat `.env.development.local` dengan URL, anon key, dan **service role key** project itu (lihat [.env.example](../.env.example)), dan atur *Site URL* serta *Redirect URL* (`http://localhost:3000`, `http://localhost:3000/auth/callback`) di Authentication → URL Configuration. Login Google/GitHub perlu Client ID/Secret di Authentication → Providers.

> `000_baseline_schema.sql` **disusun ulang dari kode**, bukan di-dump dari production. Sebelum dipakai sebagai acuan production, bandingkan dengan `pg_dump --schema-only` (bagian 2).

### Project test yang ada

`certify-test` (ref `sizkerfuugstymsxxehs`, Singapura, paket Free) dibuat 23 Okt 2026 dengan langkah di atas, berisi akun owner dan tenant **PT Universal Big Data** (role `owner`, `subscription = true`). Diuji dengan `npm run test:rls` (25 pemeriksaan lulus) dan UI di Chrome: login, RLS (anon/owner), upaya eskalasi role (ditolak), upload storage. Catatan penerapan: pada MCP Supabase, migrasi yang berisi `drop ...` ditolak otomatis sebagai destruktif, jadi `011` (berisi `drop policy`) **belum diterapkan** di sana.

Pelajaran dari pengujian itu: trigger pelindung kolom privileged semula `SECURITY DEFINER`, sehingga `current_user` selalu pemilik fungsi dan pemeriksaannya tidak pernah memblokir siapa pun. Sejak migrasi 015 pelindungnya bukan trigger lagi, melainkan grant (`authenticated` hanya `SELECT` di `profiles`). **Selalu uji aturan keamanan dengan upaya serangan sungguhan**, bukan hanya membaca kodenya.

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
| `009_security_rls_hardening.sql` | Hardening RLS (lihat SECURITY_REMEDIATION_PLAN Fase 7). Production: **belum dijalankan**; jalankan `scripts/sql/audit-rls.sql` dulu | Production: belum. Project test `certify-test`: sudah | 23 Okt 2026 (test) | |
| `000_baseline_schema.sql` | Baseline fresh install (hasil susun ulang, memuat 001–008) | Hanya project test | 23 Okt 2026 | |
| `010_storage_buckets.sql` | Bucket + kebijakan storage | Production: belum. Test: sudah | 23 Okt 2026 (test) | |
| `011_rls_lint_polish.sql` | Poles policy (opsional) | Belum | | |
| `012_certificate_numbering.sql` | Tabel `certificate_counters`, fungsi `next_certificate_seq()`, index unik `check_number` | Production: belum. Test: sudah | 23 Okt 2026 (test) | |
| `013_certificate_pdf.sql` | Kolom `certificates.pdf_url`, MIME `application/pdf` di bucket `templates` & `certificates` | Production: belum. Test: sudah | 23 Okt 2026 (test) | |
| `014_certificate_render_data.sql` | Tabel `certificate_render_data` + RLS anggota tenant (render ulang setelah edit) | Belum | | |
| `015_profiles_replace_whitelist.sql` | `profiles` + trigger pembuat profil; memindahkan data `email_whitelist` dan `users`; `is_dashboard_user()` membaca `profiles` | Belum | | |
| `016_drop_email_whitelist_and_users.sql` | Hapus tabel lama (setelah 015 + deploy + verifikasi) | Belum | | |
| `017_tenant_owner_membership.sql` | Trigger `on_tenant_created`: pembuat tenant otomatis jadi anggota `owner`; mengisi tenant lama yang belum punya baris | Belum | | |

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
| `profiles` | `id` = `auth.users.id` | Tidak (user hanya membaca barisnya sendiri) | Trigger `on_auth_user_created` (insert) dan server/service role (update) |
| `certificate_counters` | `scope` (nama counter) | Tidak | Hanya lewat fungsi `next_certificate_seq()` (user dashboard) |
