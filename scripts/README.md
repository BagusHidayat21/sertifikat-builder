# Scripts

Script ini dijalankan **manual oleh developer** dari root proyek. Aplikasi tidak memanggilnya. Aturan menulis script ada di [.claude/rules/scripts.md](../.claude/rules/scripts.md).

Syarat umum:
- Node 24 (`nvm use`), dijalankan dari **root proyek** (bukan dari dalam `scripts/`).
- Script yang menyentuh database membaca `.env.local` (`NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`). **Script ini memakai service role key dan melewati RLS.** Jalankan hanya jika paham dampaknya. Jangan jalankan terhadap production tanpa backup.

## Peta folder

| Folder | Untuk apa | Script (perintah npm) |
|---|---|---|
| [`dev/`](dev/) | Alat bantu developer, tidak menyentuh database | `npm run clean`, `npm run fix:build`, `npm run find:unused`, `npm run pwa:icons`, `npm run test:rls` |
| [`admin/`](admin/) | Mengelola role, subscription, dan status aktif akun di tabel `profiles` | `npm run user:role`, `user:status`, `user:list` |
| [`storage/`](storage/) | Memeriksa/memperbaiki Supabase Storage dan thumbnail | `npm run check:storage`, `npm run thumbnails:regenerate` |
| [`migrations/`](migrations/) | Migrasi **data sekali jalan** (bukan migrasi skema) | `npm run migrate:storage`, `npm run migrate:xid` |
| [`sql/`](sql/) | Query SQL lepas untuk SQL Editor Supabase (audit/perbaikan) | tidak ada, dijalankan manual |

Perubahan **skema** database ada di [`../migrations/`](../migrations/), bukan di sini.

**SQL reset:** [sql/reset-app-schema.sql](sql/reset-app-schema.sql) mengosongkan skema Certify di database yang boleh dibuang, lalu pasang ulang dengan `migrations/full_schema.sql`. Jangan dipakai di database berisi data.

## Yang paling sering dipakai

```bash
# Menjadikan seseorang owner/manager/staff (satu-satunya cara resmi mengubah role global)
# (orangnya harus sudah mendaftar; profil dibuat otomatis oleh database)
npm run user:role -- user@contoh.com owner --dry-run   # lihat dulu
npm run user:role -- user@contoh.com owner --subscription=on
npm run user:status -- disable user@contoh.com         # nonaktifkan akun (API menjawab 403)
npm run user:list

# Bersihkan cache Next.js bila build/dev aneh
npm run clean

# Cari file yang tidak diimpor siapa pun (jalankan sebelum merapikan kode)
npm run find:unused
```

`thumbnails:regenerate` memanggil route internal `/api/regenerate-thumbnails` dan butuh `INTERNAL_API_SECRET` di `.env.local` (nilainya sama dengan di server).

## Menguji keamanan database

`TEST_EMAIL=owner@contoh.com TEST_PASSWORD='…' npm run test:rls` menjalankan puluhan pemeriksaan hitam-kotak lewat REST API Supabase (RLS, upaya eskalasi role, akses anonim, storage). Hanya mau berjalan terhadap project test yang dikenal (atau `ALLOW_ANY_PROJECT=1`), karena ia menulis dan menghapus beberapa baris. Untuk membuat akun owner di project test: [sql/seed-test-owner.sql](sql/seed-test-owner.sql).

## Catatan

- `sql/audit-rls.sql` bersifat read-only. `sql/fix-profile-storage-policy.sql` **mengubah** policy storage; baca isinya dulu.
- Migrasi di `migrations/` aman dijalankan ulang (sudah dirancang idempotent), tetapi tetap pakai `--dry-run` lebih dulu bila tersedia. Penjelasan UUID → XID: [migrations/README.md](migrations/README.md).
- Menambah script baru: taruh di folder yang sesuai, tambahkan komentar `Usage:` di bagian atas file, daftarkan di `package.json` bila dipakai rutin, dan tambahkan baris di tabel di atas.
