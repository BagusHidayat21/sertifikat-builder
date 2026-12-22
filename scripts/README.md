# Scripts

Script ini dijalankan **manual oleh developer** dari root proyek. Aplikasi tidak memanggilnya. Aturan menulis script ada di [.claude/rules/scripts.md](../.claude/rules/scripts.md).

Syarat umum:
- Node `>=24` (`nvm use`), dijalankan dari **root proyek** (bukan dari dalam `scripts/`).
- Script admin/storage/migrasi umumnya membaca `.env.local` dengan `NEXT_PUBLIC_SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY` (**melewati RLS**; kecuali `list-members.js` yang memakai `NEXT_PUBLIC_SUPABASE_ANON_KEY`). Jangan jalankan terhadap production tanpa backup.

## Peta folder

| Folder | Script | Perintah pnpm / Node | Keterangan |
|---|---|---|---|
| `dev/` | `clear-cache.js` | `pnpm clean` | Hapus cache `.next` |
| `dev/` | `find-unused.js` | `pnpm find:unused` | Cari file `src/` yang tidak terjangkau dari route |
| `dev/` | `generate-pwa-icons.js` | `pnpm pwa:icons` | Generate ikon PWA di `public/icons/` |
| `dev/` | `test-rls.sh` | `pnpm test:rls` | 18 pemeriksaan RLS hitam-kotak via REST |
| `admin/` | `set-role.js` | `pnpm user:role`, `user:status`, `user:list` | Kelola role, subscription, dan status aktif di `profiles` |
| `admin/` | `list-members.js` | `node scripts/admin/list-members.js` | Tampilkan daftar baris `members` (memakai `NEXT_PUBLIC_SUPABASE_ANON_KEY`) |
| `storage/` | `check-storage-status.js` | `pnpm check:storage` | Cek status penyimpanan sertifikat (Storage vs data URL) |
| `storage/` | `check-template-storage-status.js` | `node scripts/storage/check-template-storage-status.js` | Cek apakah semua template sudah memakai URL Storage |
| `storage/` | `setup-profile-storage.js` | `node scripts/storage/setup-profile-storage.js` | Buat/siapkan bucket Storage `profile` (5 MB, gambar) |
| `storage/` | `cleanup-orphan-certificates.js` | `pnpm storage:cleanup-orphans` | Cek/hapus file yatim bucket `certificates` (default dry-run) |
| `storage/` | `cleanup-orphan-storage.js` | `pnpm storage:cleanup-all-orphans` | Cek/hapus file yatim seluruh bucket (`certificates`, `templates`, `profile`, `tenants`; default dry-run) |
| `storage/` | `regenerate-thumbnails.js` | `pnpm thumbnails:regenerate` | Panggil `/api/regenerate-thumbnails` (butuh `INTERNAL_API_SECRET`) |
| `migrations/` | `migrate-to-storage.js` | `pnpm migrate:storage` (`:dry`, `:all`) | Migrasi gambar sertifikat data URL → Supabase Storage |
| `migrations/` | `migrate-templates-to-storage.js` | `node scripts/migrations/migrate-templates-to-storage.js` | Migrasi gambar template lokal (`public/template/`) → bucket `templates` |
| `migrations/` | `migrate-uuid-to-xid.js` | `pnpm migrate:xid` (`:verify`) | Tambahkan `xid` pendek ke sertifikat lama yang hanya punya UUID |
| `sql/` | `seed-test-owner.sql` | dijalankan manual | Seed akun owner untuk project uji coba |

Perubahan **skema** database ada di [`../supabase/migrations/`](../supabase/migrations/) (Supabase CLI, `pnpm db:*`), bukan di sini. Lihat [docs/DATABASE.md](../docs/DATABASE.md).

## Yang paling sering dipakai

```bash
# Kelola role & status akun (satu-satunya cara resmi mengubah role global)
pnpm user:role user@contoh.com owner --dry-run
pnpm user:role user@contoh.com owner --subscription=on
pnpm user:status disable user@contoh.com
pnpm user:list

# Bersihkan cache Next.js / cari kode mati / ikon PWA
pnpm clean
pnpm find:unused
pnpm pwa:icons

# Audit file yatim di Storage (tambahkan -- --delete untuk menghapus)
pnpm storage:cleanup-orphans
pnpm storage:cleanup-all-orphans
```

`thumbnails:regenerate` memanggil route internal `/api/regenerate-thumbnails` dan membutuhkan `INTERNAL_API_SECRET` di `.env.local` (nilainya sama dengan di server).

## Migrasi data sekali jalan (`scripts/migrations/`)

Semua script di `scripts/migrations/` membutuhkan `NEXT_PUBLIC_SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY` di `.env.local`, dan aman dijalankan ulang (idempotent).

- **`migrate-to-storage.js`** — memindahkan gambar sertifikat dari data URL base64 ke Supabase Storage.
  - `pnpm migrate:storage:dry` (cek dulu), `node scripts/migrations/migrate-to-storage.js --limit 10`, atau `pnpm migrate:storage:all`.
- **`migrate-templates-to-storage.js`** — memindahkan file desain template dari folder lokal `public/template/` ke bucket `templates`.
  - `node scripts/migrations/migrate-templates-to-storage.js`.
- **`migrate-uuid-to-xid.js`** — panduan cepat **UUID → XID**:
  - Mengisi kolom `xid` (ID pendek) pada baris `certificates` yang masih kosong/null, **tanpa menghapus UUID/`public_id`** sehingga tautan lama tetap kompatibel.
  - Jalankan: `pnpm migrate:xid` (migrasi + verifikasi otomatis).
  - Cek hasil saja: `pnpm migrate:xid:verify`.

## Menguji keamanan database

Lapis pertama adalah test pgTAP di database (`pnpm db:test`, lihat [docs/DATABASE.md](../docs/DATABASE.md)).

`pnpm test:rls` menjalankan **18 pemeriksaan** hitam-kotak lewat REST API Supabase (RLS, upaya eskalasi role, akses anonim, dan Storage). Skrip ini hanya berjalan terhadap stack lokal atau project test yang dikenal (atau dengan `ALLOW_ANY_PROJECT=1`). Perintah lengkap ada di header [dev/test-rls.sh](dev/test-rls.sh). Akun owner untuk project uji dibuat dengan [sql/seed-test-owner.sql](sql/seed-test-owner.sql); stack lokal sudah punya akun dari seed.

## Menambah script baru

Taruh di folder yang sesuai, tambahkan komentar `Usage:` di header file, daftarkan di `package.json` bila dipakai rutin, dan tambahkan barisnya di tabel atas.
