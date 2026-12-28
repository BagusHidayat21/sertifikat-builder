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
├── migrations/               # 24 file migrasi berurutan menurut timestamp (`pnpm db:new <nama>`)
│   ├── 20261202101818_foundation.sql                  # schema private, default privileges aman, set_updated_at()
│   ├── 20261202102026_profiles.sql                    # profiles + trigger akun baru + is_dashboard_user()
│   ├── 20261202102028_tenants.sql                     # tenants, tenant_members, tenant_invites + is_tenant_member()
│   ├── 20261202102030_members.sql                     # peserta (data pribadi)
│   ├── 20261202102032_templates.sql                   # desain sertifikat
│   ├── 20261202102034_certificates.sql                # sertifikat, penomoran atomik, render data
│   ├── 20261202102036_storage.sql                     # 4 bucket + policy storage
│   ├── 20261202102211_public_access.sql               # SEMUA yang boleh dibaca pengunjung tanpa login
│   ├── 20261203015310_tenant_slugs.sql                # slug unik organisasi untuk URL /org/[org]
│   ├── 20261203031040_tenant_team.sql                 # RPC public.tenant_team()
│   ├── 20261207053918_add_certificate_batch_name.sql  # kolom batch_name di certificates
│   ├── 20261215040000_add_certificate_email_sent_at.sql # pelacakan pengiriman email sertifikat
│   ├── 20261215050000_global_i18n_preferences.sql     # M1: preferred_locale, timezone, billing_currency
│   ├── 20261221130000_m2_rbac_storage_audit.sql       # M2: platform_role, audit_logs, storage helpers, list_my_certificates()
│   ├── 20261221133000_m2_security_hardening.sql       # M2: guard immutability, active tenant helper, write storage helpers
│   ├── 20261222010323_audit_scaling_rpcs.sql          # allocate_certificate_seq_batch, list_tenant_batch_counts, find_referenced_storage_paths
│   ├── 20261223013955_tenant_code.sql                 # kode organisasi unik ({CODE}-{YYMMDD}-{SEQ:03})
│   ├── 20261223015952_template_slugs.sql              # slug template unik per tenant (/org/[org]/templates/[slug])
│   ├── 20261224010000_m3_billing_and_atomic_issuance.sql # M3: wallet, pricing, promo, ledger immutable, billing_exempt, atomic issuance RPC, self-serve create_organization
│   ├── 20261228014113_m3_security_hardening.sql          # M3.1: penguncian policy write/delete & revoke direct INSERT certificates
│   ├── 20261228015619_m4_topup_payment_rpc.sql           # M4: RPC apply_topup_payment & mark_topup_order_status (service_role only)
│   ├── 20261228031000_m4_promo_bonus_credit_types.sql    # M4: dukungan promo bonus_percent & bonus_fixed_minor
│   └── 20261228040000_m5_retention_and_notifications.sql # M5: kolom retensi 10 thn, retention_renewals, notifications, RPC renewal & sweep
├── seed.sql                  # data dev lokal (akun owner, tenant, sertifikat contoh). Tidak pernah ke server
└── tests/database/*.test.sql # 16 file pgTAP (00_conventions s.d. 15_m5_retention_and_notifications)
```

Delapan file pertama adalah **baseline** skema. `scripts/sql/` berisi [`seed-test-owner.sql`](../scripts/sql/seed-test-owner.sql) untuk membuat akun owner dan tenant di project uji. (Skrip transisi lama `adopt-supabase-baseline.sql` sudah dihapus setelah baseline selesai.)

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

Login lokal dari seed: `owner@certify.local` / `certify-local-dev`. Sertifikat publik contoh: `/verify/DEV/0001/2026` (dipakai juga untuk `E2E_CERT_NO`). Email auth lokal tidak benar-benar terkirim; lihat di Mailpit (`http://127.0.0.1:54324`).

## 3. Model data dan keamanan

### Tabel (10 tabel)

| Tabel                     | Kunci tenant           | Dibaca tanpa login                                                        | Ditulis oleh                                                                                           |
| ------------------------- | ---------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `profiles`                | `id` = `auth.users.id` | Tidak                                                                     | Trigger akun baru (insert), server/service role (update). `authenticated` hanya `SELECT` baris sendiri |
| `tenants`                 | `id`, `owner_user_id`  | Tidak                                                                     | User dashboard (buat), owner (ubah/hapus)                                                              |
| `tenant_members`          | `tenant_id`            | Tidak                                                                     | Trigger tenant baru (owner), owner/manager, server (terima undangan)                                   |
| `tenant_invites`          | `tenant_id`            | Tidak (token dicek server)                                                | Owner/manager                                                                                          |
| `members`                 | `tenant_id`            | Hanya `id, name, organization` milik peserta yang punya sertifikat publik | Anggota tenant                                                                                         |
| `templates`               | `tenant_id`            | Ya                                                                        | Anggota tenant                                                                                         |
| `certificates`            | `tenant_id`            | Ya, jika `is_public`                                                      | Anggota tenant                                                                                         |
| `certificate_counters`    | `scope`                | Tidak                                                                     | Hanya fungsi `next_certificate_seq()` / `allocate_certificate_seq_batch()`                             |
| `certificate_render_data` | `tenant_id`            | Tidak                                                                     | Anggota tenant                                                                                         |
| `audit_logs`              | `tenant_id` (nullable) | Tidak                                                                     | Append-only (immutable, dijaga `private.guard_audit_logs_immutable()`) via server / RPC                |

### RPC publik (6 fungsi) & helper `private`

- **RPC `public`:**
  1. `next_certificate_seq(p_scope)` — nomor urut atomik per scope.
  2. `tenant_team(p_tenant)` — daftar tim organisasi untuk anggota berhak.
  3. `list_my_certificates()` — daftar sertifikat milik penerima yang login (`/my-certificates`).
  4. `allocate_certificate_seq_batch(...)` _(lokal di `20261222010323_audit_scaling_rpcs.sql`, menunggu verifikasi Docker & apply prod)_.
  5. `list_tenant_batch_counts(...)` _(lokal, menunggu verifikasi Docker & apply prod)_.
  6. `find_referenced_storage_paths(...)` _(lokal, menunggu verifikasi Docker & apply prod)_.
- **Helper `private` (akses M2 & RLS):** `is_tenant_member`, `is_tenant_owner`, `is_dashboard_user`, `is_active_tenant_member`, `is_platform_role`, `try_uuid`, `can_access_tenant_storage`, `can_write_tenant_storage`, `can_access_profile_storage`, `can_write_profile_storage`, `guard_tenant_protected_columns`, `guard_audit_logs_immutable`.

Bucket storage `templates`, `certificates`, `profile`, dan `tenants` diatur oleh policy berbasis helper M2 di atas.

### Tabel M3–M5 tambahan

| Tabel | Kunci | Catatan |
| --- | --- | --- |
| `pricing_catalog`, `promo_codes`, `platform_settings` | global / `tenant_id` nullable | Tarif per aksi/mata uang, promo diskon harga & bonus kredit (`percent`, `fixed_minor`, `bonus_percent`, `bonus_fixed_minor`) |
| `tenant_wallets`, `credit_ledger` | `tenant_id` | Wallet integer minor unit & ledger immutable append-only |
| `topup_orders`, `invoices`, `payment_events` | `tenant_id` / `provider` | Order pembayaran Midtrans/PayPal, invoice PDF, dan idempotency webhook |
| `retention_renewals` | `tenant_id`, `certificate_id` | Jejak audit perpanjangan retensi penyimpanan +10 tahun |
| `notifications` | `user_id` | Notifikasi in-app per pengguna (`SELECT`/`UPDATE read_at` khusus pemilik) |

### RPC publik tambahan (M3–M5)

- `issue_certificate_with_credit`, `check_issue_quote`, `grant_welcome_bonus`, `refund_ledger_entry`, `admin_adjust_wallet`, `create_organization` (M3)
- `apply_topup_payment`, `mark_topup_order_status` (M4 — `service_role` only)
- `renew_certificate_retention` (M5 — atomic & anti-IDOR, `authenticated`/`service_role`)
- `process_certificate_retention_sweep` (M5 — sweep harian & notifikasi, `service_role` only)

### Prinsip yang dijaga baseline (dan dicek pgTAP `00_conventions`)

1. **Tidak ada izin otomatis.** Supabase biasanya memberi `anon` dan `authenticated` hak penuh atas setiap tabel baru, sehingga satu-satunya penjaga adalah RLS. Baseline mencabut default itu (`alter default privileges`). Setiap migrasi memberi `GRANT` yang dibutuhkan tepat di samping objeknya.
2. **RLS menyala di semua tabel `public`**, setiap policy menyebut role-nya, dan `auth.uid()` ditulis `(select auth.uid())`.
3. **Fungsi internal ada di schema `private`.** Helper RLS dan fungsi trigger tidak bisa dipanggil lewat API. Hanya 6 RPC di atas yang berada di schema `public`.
4. **Fungsi `SECURITY DEFINER` selalu `set search_path = ''`** dengan nama objek lengkap (`public.tabel`).
5. **Semua akses publik ada di satu file** (`public_access`). Untuk mengaudit "apa yang terlihat tanpa login", cukup baca file itu.
6. **Batas keamanan = keanggotaan aktif tenant**, bukan sekadar `profiles.role` atau status login.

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
   - `/verify/<no>` saat logout;
   - generate satu sertifikat;
   - edit template.
7. Catat di §6.

Urutan dengan deploy aplikasi: migrasi yang **menambah** sesuatu dijalankan **sebelum** kode yang memakainya di-merge ke `main`. Migrasi yang **menghapus** dijalankan **setelah** kode berhenti memakainya.

### 5.2 Project uji / database baru

Database kosong cukup `db push` (§5.1) lalu [`seed-test-owner.sql`](../scripts/sql/seed-test-owner.sql) di SQL Editor.

Setelah itu atur di Studio server:

- Authentication → URL Configuration: _Site URL_ dan _Redirect URL_ (`…/auth/callback`);
- Authentication → Providers: Client ID/Secret Google/GitHub.

## 6. Riwayat penerapan

| Server                                      | Status migrasi                                                                         | Migrasi terakhir | Tanggal | Oleh |
| ------------------------------------------- | -------------------------------------------------------------------------------------- | ---------------- | ------- | ---- |
| Production (self-hosted)                    | Konfirmasi via `supabase migration list --remote`; `20261222010323` belum diterapkan   | —                |         |      |
| `certify-test` (ref `sizkerfuugstymsxxehs`) | Konfirmasi via `supabase migration list --remote`; `20261222010323` belum diterapkan   | —                |         |      |

Sumber kebenaran tetap `supabase migration list --remote`; tabel ini hanya catatan siapa dan kapan.

## 7. Menguji keamanan

Ada tiga lapis pengujian keamanan.

1. **pgTAP** (`pnpm db:test`, **9 file**), di dalam database dan selalu di-rollback:
   - `00_conventions`: RLS di semua tabel, primary key, policy menyebut role, `search_path` fungsi definer, izin `anon` minimal, daftar RPC publik.
   - `01_tenant_isolation`: user tenant A tidak bisa membaca atau mengubah data tenant B, tidak bisa menaikkan role sendiri, user biasa tidak bisa membuat tenant atau nomor sertifikat, manager tidak bisa memberi role owner.
   - `02_public_access`: `anon` hanya melihat sertifikat publik dan peserta yang punya sertifikat publik, tanpa email; tabel lain menjawab `permission denied`.
   - `03_auth_and_storage`: metadata signUp tidak bisa memberi role; sinkron email; hak upload per bucket.
   - `04_tenant_slugs`: keunikan dan aturan slug organisasi.
   - `05_tenant_team`: RPC `tenant_team()`.
   - `06_certificate_batch_name`: kolom `batch_name`.
   - `07_m2_rbac_audit`: `platform_role`, immutability `audit_logs`, isolasi storage M2, `list_my_certificates()`.
   - `08_audit_scaling_rpcs`: RPC `allocate_certificate_seq_batch`, `list_tenant_batch_counts`, dan `find_referenced_storage_paths`.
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
