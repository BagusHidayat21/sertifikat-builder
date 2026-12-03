# Database (Supabase self-hosted)

Database memakai Supabase **self-hosted**: Postgres 17, Auth, Storage, dan PostgREST. Skema dikelola sebagai kode dengan **Supabase CLI**. Folder [`supabase/`](../supabase) adalah satu-satunya sumber kebenaran skema. Riwayat migrasi tercatat otomatis di database (`supabase_migrations.schema_migrations`), dan semua perubahan diuji dulu di stack lokal (Docker) sebelum menyentuh server.

- Aturan menulis query dan RLS: [.claude/rules/supabase-and-database.md](../.claude/rules/supabase-and-database.md).
- Kebijakan keamanan: [SECURITY.md](SECURITY.md).
- Membaca skema lewat agen AI (MCP, hanya baca): [MCP.md](MCP.md).

---

## 1. Isi folder

```
supabase/
├── config.jsonc              # config stack LOKAL (port, auth URL, Postgres 17). Bukan config server
├── migrations/               # skema, berurutan menurut timestamp. Dibuat dengan `pnpm db:new <nama>`
│   ├── 20261202101818_foundation.sql     # schema private, default privileges aman, set_updated_at()
│   ├── 20261202102026_profiles.sql       # profiles + trigger akun baru + is_dashboard_user()
│   ├── 20261202102028_tenants.sql        # tenants, tenant_members, tenant_invites + is_tenant_member()
│   ├── 20261202102030_members.sql        # peserta (data pribadi)
│   ├── 20261202102032_templates.sql      # desain sertifikat
│   ├── 20261202102034_certificates.sql   # sertifikat, penomoran atomik, render data
│   ├── 20261202102036_storage.sql        # 4 bucket + policy storage
│   └── 20261202102211_public_access.sql  # SEMUA yang boleh dibaca pengunjung tanpa login
├── seed.sql                  # data dev lokal (akun owner, tenant, sertifikat contoh). Tidak pernah ke server
└── tests/database/*.test.sql # pgTAP: konvensi skema, isolasi tenant, akses publik, trigger, storage
```

Delapan file pertama adalah **baseline**: skema lengkap yang dirancang ulang dari nol. Baseline menggantikan folder `migrations/` lama (22 file, nomor ganda, `full_schema.sql` yang disinkronkan manual). File lama hanya ada di riwayat git.

`scripts/sql/` berisi SQL lepas yang tidak termasuk migrasi:

- [`adopt-supabase-baseline.sql`](../scripts/sql/adopt-supabase-baseline.sql): **sekali pakai**, untuk database yang dibangun dari folder lama (§5.2).
- [`seed-test-owner.sql`](../scripts/sql/seed-test-owner.sql): membuat akun owner dan tenant di project **uji** yang di-hosting.

## 2. Development lokal

Butuh Docker. Perintah dijalankan dari root repo.

```bash
pnpm db:start     # stack lokal: Postgres, Auth, REST, Storage, Studio (http://127.0.0.1:54323), Mailpit
pnpm db:status    # URL dan key lokal (publishable/secret) untuk .env.development.local
pnpm db:reset     # bangun ulang DB lokal dari migrations/ + seed.sql (menghapus data lokal)
pnpm db:test      # pgTAP (supabase/tests/database)
pnpm db:lint      # plpgsql_check: error tipe di fungsi
pnpm db:stop
```

Supaya `pnpm dev` memakai stack lokal, isi `.env.development.local`. File ini hanya dibaca saat `next dev` dan tidak pernah di-commit. Isinya:

- `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321`;
- key publishable ke `NEXT_PUBLIC_SUPABASE_ANON_KEY`;
- key secret ke `SUPABASE_SERVICE_ROLE_KEY`.

Ambil key dari `pnpm db:status`. Key lokal adalah nilai bawaan CLI, bukan rahasia.

Login lokal dari seed: `owner@certify.local` / `certify-local-dev`. Sertifikat publik contoh: `/cek/DEV/0001/2026` (dipakai juga untuk `E2E_CERT_NO`). Email auth lokal tidak benar-benar terkirim; lihat di Mailpit (`http://127.0.0.1:54324`).

## 3. Model data dan keamanan

### Tabel

| Tabel                     | Kunci tenant           | Dibaca tanpa login                                                        | Ditulis oleh                                                                                           |
| ------------------------- | ---------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `profiles`                | `id` = `auth.users.id` | Tidak                                                                     | Trigger akun baru (insert), server/service role (update). `authenticated` hanya `SELECT` baris sendiri |
| `tenants`                 | `id`, `owner_user_id`  | Tidak                                                                     | User dashboard (buat), owner (ubah/hapus)                                                              |
| `tenant_members`          | `tenant_id`            | Tidak                                                                     | Trigger tenant baru (owner), owner/manager, server (terima undangan)                                   |
| `tenant_invites`          | `tenant_id`            | Tidak (token dicek server)                                                | Owner/manager                                                                                          |
| `members`                 | `tenant_id`            | Hanya `id, name, organization` milik peserta yang punya sertifikat publik | Anggota tenant                                                                                         |
| `templates`               | `tenant_id`            | Ya                                                                        | Anggota tenant                                                                                         |
| `certificates`            | `tenant_id`            | Ya, jika `is_public`                                                      | Anggota tenant                                                                                         |
| `certificate_counters`    | `scope`                | Tidak                                                                     | Hanya fungsi `next_certificate_seq()`                                                                  |
| `certificate_render_data` | `tenant_id`            | Tidak                                                                     | Anggota tenant                                                                                         |

Bucket storage `templates`, `certificates`, `profile`, dan `tenants` semuanya publik untuk dibaca lewat URL. Hak tulisnya diatur di `20261202102036_storage.sql`.

### Prinsip yang dijaga baseline (dan dicek pgTAP `00_conventions`)

1. **Tidak ada izin otomatis.** Supabase biasanya memberi `anon` dan `authenticated` hak penuh atas setiap tabel baru, sehingga satu-satunya penjaga adalah RLS. Baseline mencabut default itu (`alter default privileges`). Setiap migrasi memberi `GRANT` yang dibutuhkan tepat di samping objeknya.
2. **RLS menyala di semua tabel `public`**, setiap policy menyebut role-nya, dan `auth.uid()` ditulis `(select auth.uid())`.
3. **Fungsi internal ada di schema `private`.** Helper RLS (`is_tenant_member`, `is_tenant_owner`, `is_dashboard_user`) dan fungsi trigger tidak bisa dipanggil lewat API. Satu-satunya RPC adalah `public.next_certificate_seq`.
4. **Fungsi `SECURITY DEFINER` selalu `set search_path = ''`** dengan nama objek lengkap (`public.tabel`).
5. **Semua akses publik ada di satu file** (`public_access`). Untuk mengaudit "apa yang terlihat tanpa login", cukup baca file itu.
6. **Batas keamanan = keanggotaan tenant**, bukan `profiles.role`. Role global bisa didapat lewat langganan demo.

## 4. Menulis migrasi baru

```bash
pnpm db:new add_member_tags            # membuat supabase/migrations/<timestamp>_add_member_tags.sql (kosong)
# tulis SQL-nya, lalu:
pnpm db:reset                          # gagal = perbaiki file, ulangi
# tambah/ubah test di supabase/tests/database/, lalu:
pnpm db:test && pnpm db:lint
```

Jangan membuat atau mengganti nama file migrasi dengan tangan; nama dan timestamp-nya dibuat oleh CLI.

Contoh tabel baru milik tenant:

```sql
-- member_tags: label bebas untuk peserta, per tenant.

create table public.member_tags (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null references public.tenants (id) on delete cascade,
  member_id  uuid not null references public.members (id) on delete cascade,
  label      text not null check (length(label) between 1 and 50),
  created_at timestamptz not null default now()
);
comment on table public.member_tags is 'Free-form labels on members, per tenant.';

create index member_tags_tenant_id_idx on public.member_tags (tenant_id);
create index member_tags_member_id_idx on public.member_tags (member_id);

alter table public.member_tags enable row level security;

grant select, insert, update, delete on public.member_tags to authenticated, service_role;

create policy member_tags_all_tenant_member on public.member_tags
  for all to authenticated
  using (private.is_tenant_member(tenant_id))
  with check (private.is_tenant_member(tenant_id));
```

Aturan:

- **Maju saja.** Jangan pernah mengubah migrasi yang sudah diterapkan di server mana pun. Perbaikan = migrasi baru. Rollback = migrasi baru yang membalik perubahan, atau restore backup.
- **Tanpa `begin;`/`commit;`.** CLI menjalankan setiap file dalam satu transaksi, jadi file gagal seluruhnya, tidak sebagian.
- Tidak perlu `if not exists` / `drop … if exists`: riwayat migrasi memastikan setiap file berjalan sekali.
- Penamaan:
  - policy `<tabel>_<operasi>_<siapa>` (`members_all_tenant_member`);
  - index `<tabel>_<kolom>_idx`, index unik `<tabel>_<kolom>_key`;
  - trigger `updated_at`: `<tabel>_set_updated_at`.
- Tabel baru di `public`:
  - wajib punya primary key, `enable row level security`, `GRANT` eksplisit, policy, dan `comment on table`;
  - wajib punya index untuk setiap foreign key dan setiap kolom yang dipakai policy.
- Fungsi baru: taruh di `private` kecuali memang RPC. Tulis `revoke all … from public` lalu `grant execute` ke role yang perlu. Fungsi yang memeriksa siapa pemanggilnya harus `security invoker`.
- Akses `anon` baru: masukkan ke migrasi baru yang jelas menyebut "public access", dan tambah test di `02_public_access.test.sql`.
- **Perubahan yang merusak** (drop/rename kolom yang dipakai kode) dilakukan dua langkah:
  1. deploy kode yang tidak lagi memakai kolom itu;
  2. jalankan migrasi drop-nya di rilis berikutnya.
- Setelah mengubah skema, perbarui tipe di `features/<x>/types.ts` dan kolom select di `selects.ts`.

## 5. Menerapkan ke server

Target server memakai URL Postgres langsung, disimpan di variabel shell. URL ini tidak pernah ditulis ke file atau di-commit:

```bash
read -rs DB_URL   # postgresql://postgres:<password>@<host>:5432/postgres
export DB_URL
```

### 5.1 Alur rutin (setelah baseline diadopsi)

1. **Backup**: `pg_dump "$DB_URL" -Fc -f certify_$(date +%F).dump`. Simpan di luar repo.
2. Cek riwayat: `pnpm exec supabase migration list --remote="$DB_URL"`.
3. Lihat yang akan dijalankan: `pnpm exec supabase db push --remote="$DB_URL" --dry-run`.
4. Terapkan: `pnpm exec supabase db push --remote="$DB_URL"` (CLI meminta konfirmasi).
5. `migration list --remote` lagi; kolom Local dan Remote harus sama.
6. Uji aplikasi:
   - login;
   - `/cek/<no>` saat logout;
   - generate satu sertifikat;
   - edit template.
7. Catat di §6.

Urutan dengan deploy aplikasi: migrasi yang **menambah** sesuatu dijalankan **sebelum** kode yang memakainya di-merge ke `main`. Migrasi yang **menghapus** dijalankan **setelah** kode berhenti memakainya.

### 5.2 Sekali saja: adopsi baseline di database yang sudah ada

Production saat ini dibangun dari folder `migrations/` lama (kondisi `full_schema.sql`). Isinya sama dengan baseline baru, hanya beda nama dan beberapa perbaikan. [`adopt-supabase-baseline.sql`](../scripts/sql/adopt-supabase-baseline.sql) mengubahnya ke baseline tanpa menghapus data, dalam satu transaksi.

Perubahannya:

- menghapus tabel `scores` dan dua kolom `templates` yang tidak dipakai;
- `tenant_id` menjadi `NOT NULL`;
- `anon` hanya boleh membaca peserta yang punya sertifikat publik;
- izin default `anon`/`authenticated` di semua tabel dicabut;
- helper dipindah ke schema `private`.

Skrip berhenti tanpa mengubah apa pun bila prasyaratnya tidak terpenuhi, misalnya `scores` masih berisi data atau ada baris tanpa `tenant_id`.

1. Backup penuh (lihat §5.1). Bila bisa, tes restore backup itu.
2. Jalankan skrip transisi:
   ```bash
   psql "$DB_URL" -v ON_ERROR_STOP=1 -f scripts/sql/adopt-supabase-baseline.sql
   ```
3. Tandai 8 file baseline sebagai sudah diterapkan. Perintah ini hanya mengisi tabel riwayat dan tidak menjalankan SQL:
   ```bash
   pnpm exec supabase migration repair --status applied \
     20261202101818 20261202102026 20261202102028 20261202102030 \
     20261202102032 20261202102034 20261202102036 20261202102211 \
     --remote="$DB_URL"
   ```
4. Verifikasi:
   - `migration list --remote="$DB_URL"` menunjukkan semua versi di kedua kolom;
   - `db push --remote="$DB_URL" --dry-run` melaporkan "up to date".
5. Uji aplikasi seperti §5.1 langkah 6.
6. Catat di §6. Setelah semua server (production dan project uji) diadopsi, hapus skrip transisi dalam satu commit.

Hasil skrip ini sudah dibuktikan di stack lokal:

- Database disusun dari `full_schema.sql` lama, dengan izin default Supabase yang sama seperti live, ditambah data contoh.
- Skrip transisi lalu dijalankan pada database itu.
- Hasilnya **identik** dengan `db reset` baseline menurut `pg_dump --schema-only`. Pembandingnya: tabel, constraint, index, fungsi, trigger, policy, grant, policy storage, bucket, dan default privileges.
- Data tetap utuh, dan 45 test pgTAP lolos di database hasil transisi.

### 5.3 Project uji / database baru

Database kosong cukup `db push` (§5.1) lalu [`seed-test-owner.sql`](../scripts/sql/seed-test-owner.sql) di SQL Editor.

Setelah itu atur di Studio server:

- Authentication → URL Configuration: _Site URL_ dan _Redirect URL_ (`…/auth/callback`);
- Authentication → Providers: Client ID/Secret Google/GitHub.

## 6. Riwayat penerapan

| Server                                      | Baseline diadopsi | Migrasi terakhir | Tanggal | Oleh |
| ------------------------------------------- | ----------------- | ---------------- | ------- | ---- |
| Production (self-hosted)                    | Belum (§5.2)      | —                |         |      |
| `certify-test` (ref `sizkerfuugstymsxxehs`) | Belum (§5.2)      | —                |         |      |

Sumber kebenaran tetap `supabase migration list --remote`; tabel ini hanya catatan siapa dan kapan.

## 7. Menguji keamanan

Ada tiga lapis pengujian keamanan.

1. **pgTAP** (`pnpm db:test`), di dalam database dan selalu di-rollback:
   - `00_conventions`: RLS di semua tabel, primary key, policy menyebut role, `search_path` fungsi definer, izin `anon` minimal, satu-satunya RPC.
   - `01_tenant_isolation`: user tenant A tidak bisa membaca atau mengubah data tenant B, tidak bisa menaikkan role sendiri, user biasa tidak bisa membuat tenant atau nomor sertifikat, manager tidak bisa memberi role owner.
   - `02_public_access`: `anon` hanya melihat sertifikat publik dan peserta yang punya sertifikat publik, tanpa email; tabel lain menjawab `permission denied`.
   - `03_auth_and_storage`: metadata signUp tidak bisa memberi role; sinkron email; hak upload per bucket.
2. **Uji black-box lewat REST** (`pnpm test:rls`, [scripts/dev/test-rls.sh](../scripts/dev/test-rls.sh)). Ini serangan sungguhan lewat API dengan token user, terhadap stack lokal atau project uji, tidak pernah production. Perintah untuk stack lokal ada di header skripnya.
3. **Manual** di SQL Editor, untuk menyelidiki satu kasus:
   ```sql
   begin;
   select set_config('request.jwt.claims', '{"sub":"<uuid user B>","role":"authenticated"}', true);
   set local role authenticated;
   select count(*) from public.certificates where tenant_id = '<tenant A>';  -- hanya yang is_public
   rollback;
   ```

Setiap aturan RLS baru wajib disertai test pgTAP yang **mencoba menembusnya**, bukan hanya membaca kodenya.

## 8. Backup dan restore

```bash
pg_dump "$DB_URL" -Fc -f certify_$(date +%F).dump          # semua: skema + data + auth + storage metadata
pg_restore --list certify_YYYY-MM-DD.dump | head            # cek isi backup
```

File di Storage (gambar dan PDF) tidak ikut `pg_dump`. Cadangkan volume storage server terpisah. Backup disimpan di luar repo; `*.dump` dan `*.sql.gz` sudah di-gitignore.
