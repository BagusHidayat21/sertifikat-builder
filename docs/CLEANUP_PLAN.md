# Pembersihan Kode: Hasil & Keputusan Terbuka

Status per **23 Oktober 2026**, branch `refactor/project-structure`. Dokumen ini dulunya daftar rencana; sebagian besar sudah dikerjakan. Yang tersisa ada di bagian "Keputusan terbuka".

Alat deteksi: `npm run find:unused` ([scripts/dev/find-unused.js](../scripts/dev/find-unused.js)) menghitung file `src/` yang tidak terjangkau dari halaman/route manapun. Jalankan sebelum membuang atau menambah util "untuk jaga-jaga".

---

## Sudah dikerjakan

| Area | Hasil |
|---|---|
| Kode mati di `src/` | 62 file (±12.000 baris) dihapus: cache lama, kode PWA/offline, tiga engine render duplikat, primitive shadcn yang tak terpakai, `data-table`, helper Supabase lama. Terakhir diperiksa: tidak ada file terjangkau yang hilang (tsc, lint, dan build bersih; URL halaman sama) |
| Dependency | 22 paket dihapus: `@tanstack/*`, `@dnd-kit/*`, `recharts`, `vaul`, `html2canvas`, `next-themes`, `react-window`, `@tabler/icons-react`, beberapa `@radix-ui/*`, `tw-animate-css`, bundle analyzer. `@types/qrcode` dipindah ke devDependencies |
| File sisa | `page_backup.tsx.bak`, `next.config.ts`, `next.config.turbopack.ts`, halaman debug, aset contoh create-next-app, `b1.ico`, `headerlight.png`, `testsprite_tests/` dihapus. `backups/` dikeluarkan dari git (tetap ada di disk, di-`.gitignore`) |
| Struktur `src/` | Route group `(public)`/`(dashboard)`, komponen dipecah ke `ui/layout/shared`, fitur digabung (`cek`+`certificate-detail` → `verification`; `tenant-detail` → `tenants`), hook dipindah ke fiturnya, barrel `lib/supabase/*` diganti `@/features/*`. Lihat [ARCHITECTURE.md](ARCHITECTURE.md) |
| `scripts/` | Dikelompokkan `admin/ storage/ migrations/ dev/ sql/` + README; 9 script usang dihapus (tes bug role lama, validator PWA/optimasi, duplikat `.ts`) |
| `package.json` scripts | Ditulis ulang; tidak ada lagi perintah khusus Windows (`clean:win`, `set ANALYZE=…`). Ditambah `typecheck`, `format`, `format:check`, `find:unused` |
| Kualitas | ESLint diperbaiki (sebelumnya crash) + aturan arsitektur; Prettier + EditorConfig; seluruh `src/` diformat |
| Config | `middleware.ts` → `src/proxy.ts` (konvensi Next 16); `env.example.txt` → `.env.example` |

---

## Keputusan terbuka (perlu jawaban pemilik proyek)

| # | Item | Pilihan | Saran |
|---|---|---|---|
| 1 | **PWA setengah jadi.** `public/manifest.json` + `public/next.svg` ada, tetapi service worker tidak pernah terpasang (sudah dihapus karena kode mati) | Lengkapi PWA / hapus manifest | Hapus bila tidak ada rencana aplikasi terpasang |
| 2 | **Halaman `/categories`** tidak ada di sidebar dan tidak ditautkan dari mana pun | Pertahankan / hapus | Hapus bila tidak dipakai |
| 3 | **Script migrasi sekali jalan** di `scripts/migrations/` (`migrate-to-storage`, `migrate-templates-to-storage`, `migrate-uuid-to-xid`) | Hapus bila sudah dijalankan di production | Hapus setelah dipastikan; riwayat tetap ada di git |
| 4 | **Penyimpanan lokal lama**: route `upload-template`, `delete-template`, `generate-thumbnail`, `save-generated-certificate`, `save-generated-score` + folder `public/template`, `public/generate` | Hapus bila semua gambar sudah di Supabase Storage | Cek `npm run check:storage` dulu |
| 5 | **Route `/api/migrate-to-storage` dan `/api/cleanup-orphaned-images`** (INTERNAL) | Hapus bersama keputusan 3–4 | Ikut keputusan 3–4 |
| 6 | **`vercel.json`** tidak dipakai CI (deploy lewat GitLab + PM2) | Hapus / pertahankan | Hapus bila tidak pernah deploy ke Vercel |
| 7 | **`lib/debug/positioning-debug.ts`** dipanggil dari `CanvasEditor` | Hapus / bungkus dev-only | Bungkus `NODE_ENV === "development"` atau hapus |
| 8 | **Migrasi bernomor ganda** (`006`, `008`) dan tabel riwayat penerapan di [DATABASE.md](DATABASE.md) belum terisi | Isi setelah baseline skema diambil | Lakukan bersama menjalankan migrasi `009` |

Setelah keputusan 3–5 selesai, jalankan `npm run find:unused` lagi dan hapus sisa pemakainya.

---

## Cara membersihkan dengan aman (untuk kelak)

1. Branch: `git switch -c chore/cleanup-<apa>`.
2. `npm run find:unused`. Untuk tiap file, cari pemanggilan dinamis yang tidak terdeteksi: `grep -rn "<nama file>" src scripts`.
3. `git rm` per kelompok, lalu `npm run typecheck && npm run lint && npm run build`.
4. Satu kelompok = satu commit (`chore(cleanup): …`). Buang dependency yang jadi yatim dengan `npm uninstall`.
5. Uji manual halaman utama dan satu alur generate sertifikat.
