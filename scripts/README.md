# Scripts

Script ini dijalankan **manual oleh developer** dari root proyek. Aplikasi tidak memanggilnya. Aturan menulis script ada di [.claude/rules/scripts.md](../.claude/rules/scripts.md).

Syarat umum:
- Node 24 (`nvm use`), dijalankan dari **root proyek** (bukan dari dalam `scripts/`).
- Script yang menyentuh database membaca `.env.local` (`NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`). **Script ini memakai service role key dan melewati RLS.** Jalankan hanya jika paham dampaknya. Jangan jalankan terhadap production tanpa backup.

## Peta folder

| Folder | Untuk apa | Script (perintah pnpm) |
|---|---|---|
| [`dev/`](dev/) | Alat bantu developer, tidak menyentuh database | `pnpm clean`, `pnpm find:unused`, `pnpm pwa:icons`, `pnpm test:rls` |
| [`admin/`](admin/) | Mengelola role, subscription, dan status aktif akun di tabel `profiles` | `pnpm user:role`, `user:status`, `user:list` |
| [`storage/`](storage/) | Memeriksa/memperbaiki Supabase Storage, file yatim (semua bucket), dan thumbnail | `pnpm check:storage`, `pnpm storage:cleanup-orphans`, `pnpm storage:cleanup-all-orphans`, `pnpm thumbnails:regenerate` |
| [`migrations/`](migrations/) | Migrasi **data sekali jalan** (bukan migrasi skema) | `pnpm migrate:storage`, `pnpm migrate:xid` |
| [`sql/`](sql/) | SQL lepas yang **bukan** migrasi: adopsi baseline (sekali pakai), seed owner project uji | tidak ada, dijalankan manual |

Perubahan **skema** database ada di [`../supabase/migrations/`](../supabase/migrations/) (Supabase CLI, `pnpm db:*`), bukan di sini. Lihat [docs/DATABASE.md](../docs/DATABASE.md).

## Yang paling sering dipakai

```bash
# Menjadikan seseorang owner/manager/staff (satu-satunya cara resmi mengubah role global)
# (orangnya harus sudah mendaftar; profil dibuat otomatis oleh database)
pnpm user:role user@contoh.com owner --dry-run   # lihat dulu
pnpm user:role user@contoh.com owner --subscription=on
pnpm user:status disable user@contoh.com         # nonaktifkan akun (API menjawab 403)
pnpm user:list

# Bersihkan cache Next.js bila build/dev aneh
pnpm clean

# Cari file yang tidak diimpor siapa pun (jalankan sebelum merapikan kode)
pnpm find:unused
```

`thumbnails:regenerate` memanggil route internal `/api/regenerate-thumbnails` dan butuh `INTERNAL_API_SECRET` di `.env.local` (nilainya sama dengan di server).

## Menguji keamanan database

Lapis pertama adalah test pgTAP di database (`pnpm db:test`, lihat [docs/DATABASE.md §7](../docs/DATABASE.md#7-menguji-keamanan)).

`pnpm test:rls` menjalankan 26 pemeriksaan hitam-kotak lewat REST API Supabase: RLS, upaya eskalasi role, akses anonim, dan storage. Skrip ini hanya mau berjalan terhadap stack lokal atau project test yang dikenal (atau dengan `ALLOW_ANY_PROJECT=1`), karena ia menulis dan menghapus beberapa baris. Perintah lengkapnya ada di header [dev/test-rls.sh](dev/test-rls.sh). Akun owner untuk project test dibuat dengan [sql/seed-test-owner.sql](sql/seed-test-owner.sql); stack lokal sudah punya akun dari seed.

## Catatan

- `sql/adopt-supabase-baseline.sql` dijalankan **sekali** per database lama, mengikuti [docs/DATABASE.md §5.2](../docs/DATABASE.md#52-sekali-saja-adopsi-baseline-di-database-yang-sudah-ada), lalu dihapus.
- Migrasi data di `migrations/` aman dijalankan ulang (sudah dirancang idempotent), tetapi tetap pakai `--dry-run` lebih dulu bila tersedia. Penjelasan UUID → XID: [migrations/README.md](migrations/README.md).
- Menambah script baru: taruh di folder yang sesuai, tambahkan komentar `Usage:` di bagian atas file, daftarkan di `package.json` bila dipakai rutin, dan tambahkan baris di tabel di atas.
