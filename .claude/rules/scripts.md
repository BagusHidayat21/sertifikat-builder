---
paths:
  - "scripts/**/*"
---

# Aturan Script Maintenance (`scripts/`)

- Script dijalankan manual oleh developer. Script **tidak** boleh dipanggil dari aplikasi.
- Muat env dengan `require("dotenv").config({ path: ".env.local" })`. Jangan pernah mencetak nilai env, cukup cek ada/tidaknya.
- Script yang mengubah data wajib punya mode `--dry-run` dan mencetak ringkasan sebelum menulis.
- Script yang memanggil API route maintenance mengirim header `x-internal-secret: process.env.INTERNAL_API_SECRET`.
- Satu bahasa per script: JavaScript (CommonJS) agar bisa langsung `node scripts/<folder>/x.js`. Jangan membuat pasangan `.ts` + `.js` untuk script yang sama.
- Taruh di folder sesuai tujuan: `admin/` (user & role), `storage/` (bucket, thumbnail), `migrations/` (migrasi data sekali jalan), `dev/` (alat developer tanpa database), `sql/` (query SQL lepas). Skema database ada di `supabase/migrations/` (Supabase CLI), bukan di sini; `sql/` hanya untuk SQL lepas yang bukan migrasi.
- Setiap script baru: komentar `Usage:` di bagian atas file, dan satu baris di tabel [scripts/README.md](../../scripts/README.md).
- Daftarkan script yang dipakai rutin di `package.json` → `scripts`. Script sekali pakai yang sudah selesai dipindah ke riwayat git (hapus file), bukan dibiarkan.
- Script debug/test (`test-*.js`, `debug-*.js`) tidak boleh menyentuh database production tanpa konfirmasi eksplisit di argumen (`--yes-production`).
