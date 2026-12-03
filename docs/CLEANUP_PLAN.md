# Pembersihan Kode: Hasil & Keputusan Terbuka

Status per **23 Oktober 2026**, branch `refactor/project-structure` (sudah di-merge ke `main`; per 2 Des 2026 `pnpm find:unused` bersih). Sisa pekerjaan juga tercatat di [ROADMAP.md](ROADMAP.md) fase 5. Dokumen ini dulunya daftar rencana; sebagian besar sudah dikerjakan. Yang tersisa ada di bagian "Keputusan terbuka".

Alat deteksi: `pnpm find:unused` ([scripts/dev/find-unused.js](../scripts/dev/find-unused.js)) menghitung file `src/` yang tidak terjangkau dari halaman/route manapun. Jalankan sebelum membuang atau menambah util "untuk jaga-jaga".

---

## Sudah dikerjakan

| Area                   | Hasil                                                                                                                                                                                                                                                                                        |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Kode mati di `src/`    | 62 file (±12.000 baris) dihapus: cache lama, kode PWA/offline, tiga engine render duplikat, primitive shadcn yang tak terpakai, `data-table`, helper Supabase lama. Terakhir diperiksa: tidak ada file terjangkau yang hilang (tsc, lint, dan build bersih; URL halaman sama)                |
| Dependency             | 22 paket dihapus: `@tanstack/*`, `@dnd-kit/*`, `recharts`, `vaul`, `html2canvas`, `next-themes`, `react-window`, `@tabler/icons-react`, beberapa `@radix-ui/*`, `tw-animate-css`, bundle analyzer. `@types/qrcode` dipindah ke devDependencies                                               |
| File sisa              | `page_backup.tsx.bak`, `next.config.ts`, `next.config.turbopack.ts`, halaman debug, aset contoh create-next-app, `b1.ico`, `headerlight.png`, `testsprite_tests/` dihapus. `backups/` dikeluarkan dari git (tetap ada di disk, di-`.gitignore`)                                              |
| Struktur `src/`        | Route group `(public)`/`(dashboard)`, komponen dipecah ke `ui/layout/shared`, fitur digabung (`cek`+`certificate-detail` → `verification`; `tenant-detail` → `tenants`), hook dipindah ke fiturnya, barrel `lib/supabase/*` diganti `@/features/*`. Lihat [ARCHITECTURE.md](ARCHITECTURE.md) |
| `scripts/`             | Dikelompokkan `admin/ storage/ migrations/ dev/ sql/` + README; 9 script usang dihapus (tes bug role lama, validator PWA/optimasi, duplikat `.ts`)                                                                                                                                           |
| `package.json` scripts | Ditulis ulang; tidak ada lagi perintah khusus Windows (`clean:win`, `set ANALYZE=…`). Ditambah `typecheck`, `format`, `format:check`, `find:unused`                                                                                                                                          |
| Kualitas               | ESLint diperbaiki (sebelumnya crash) + aturan arsitektur; Prettier + EditorConfig; seluruh `src/` diformat                                                                                                                                                                                   |
| Config                 | `middleware.ts` → `src/proxy.ts` (konvensi Next 16); `env.example.txt` → `.env.example`; `vercel.json` dihapus                                                                                                                                                                               |

---

## Keputusan pemilik proyek (23 Okt 2026)

| #   | Item                                                 | Keputusan                    | Hasil                                                                                                                                                                                                                                                                                                                                                           |
| --- | ---------------------------------------------------- | ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | PWA                                                  | **Dilanjutkan**              | Selesai: installable, halaman offline, service worker aman. Lihat [PWA.md](PWA.md)                                                                                                                                                                                                                                                                              |
| 2   | Halaman `/categories`                                | **Dipertahankan**            | Tidak diubah                                                                                                                                                                                                                                                                                                                                                    |
| 3   | Script migrasi sekali jalan di `scripts/migrations/` | **Dipertahankan**            | Tidak diubah                                                                                                                                                                                                                                                                                                                                                    |
| 4   | Penyimpanan lokal lama                               | **Gunakan Supabase Storage** | Route penulis file lokal yang tidak dipanggil siapa pun dihapus (`upload-template`, `delete-template`, `save-generated-certificate`, `save-generated-score`, `generate-thumbnail`) beserta folder `public/template` dan `public/generate`. Route `migrate-to-storage` dan `cleanup-orphaned-images` ikut dihapus (scriptnya tetap ada di `scripts/migrations/`) |
| 5   | `vercel.json`                                        | **Dihapus**                  | Selesai                                                                                                                                                                                                                                                                                                                                                         |

## Yang masih terbuka

| #   | Item                                                                                                                                     | Catatan                                                                                                                                                                                                                       |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A   | **Thumbnail template masih ditulis ke disk lokal** (`generate-single-thumbnail`, `regenerate-thumbnails` → `public/template/thumbnails`) | Sejalan dengan keputusan 4: pindahkan ke bucket `templates` di Supabase Storage dan simpan URL-nya di `templates.thumbnail_path`. Saat ini hasilnya hilang tiap deploy (rsync `--delete`) dan tidak dibagi antar instance PM2 |
| B   | `lib/debug/positioning-debug.ts` dipanggil dari `CanvasEditor`                                                                           | Bungkus `NODE_ENV === "development"` atau hapus                                                                                                                                                                               |
| C   | Migrasi bernomor ganda (`006`, `008`); tabel riwayat penerapan di [DATABASE.md](DATABASE.md) belum terisi                                | Isi setelah baseline skema diambil, bersama menjalankan `009`                                                                                                                                                                 |

## Cara membersihkan dengan aman (untuk kelak)

1. Branch: `git switch -c chore/cleanup-<apa>`.
2. `pnpm find:unused`. Untuk tiap file, cari pemanggilan dinamis yang tidak terdeteksi: `grep -rn "<nama file>" src scripts`.
3. `git rm` per kelompok, lalu `pnpm typecheck && pnpm lint && pnpm build`.
4. Satu kelompok = satu commit (`chore(cleanup): …`). Buang dependency yang jadi yatim dengan `pnpm remove`.
5. Uji manual halaman utama dan satu alur generate sertifikat.
