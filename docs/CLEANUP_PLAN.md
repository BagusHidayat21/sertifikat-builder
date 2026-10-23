# Rencana Pembersihan Kode

Daftar file, dependency, dan konfigurasi yang tidak terpakai atau ganda, hasil analisis pada **23 Oktober 2026**. Setiap item sudah dicek: file tidak diimpor oleh file lain di `src/` maupun `scripts/` (dicek per alias `@/…`, impor relatif, dan nama file).

**Urutan pengerjaan:** kerjakan setelah Fase 0–6 di [SECURITY_REMEDIATION_PLAN.md](SECURITY_REMEDIATION_PLAN.md) selesai, agar tidak terjadi konflik merge. Pengecualian: item bertanda 🔒 berisi kode berisiko dan boleh dihapus lebih awal.

---

## Aturan eksekusi

1. Branch: `git checkout -b chore/cleanup-dead-code` (bukan `main`).
2. **Verifikasi ulang sebelum menghapus** setiap file. Ganti `<nama>` dengan nama file tanpa ekstensi:
   ```bash
   grep -rnE "[\"'/]<nama>[\"']" src scripts --include=*.ts --include=*.tsx --include=*.js
   ```
   Hasilnya harus kosong (selain baris yang dikomentari). Jika ada pemakai, **jangan dihapus**; catat di PR.
3. Hapus dengan `git rm <file>` per kelompok (A, B, C, …). Setelah tiap kelompok:
   `npm run build` dan `npx tsc --noEmit 2>&1 | grep -c "Cannot find module"` → harus `0`.
4. Satu kelompok = satu commit: `chore(cleanup): remove unused <kelompok>`.
5. Setelah semua kelompok selesai: buka setiap halaman (`/`, `/search`, `/cek/<no>`, `/tenants`, `/templates`, `/templates/configure`, `/certificates`, `/data`, `/profile`), lalu jalankan Quick Generate dan ekspor PDF.

---

## A. Kode sumber tidak terpakai (37 file, ±8.400 baris)

### A1. Komponen
| File | Catatan |
|---|---|
| `src/components/layout-stability.tsx` | Hanya muncul dalam komentar di `layout.tsx` |
| `src/components/scrollbar-visibility.tsx` | Sama seperti di atas |
| `src/components/lazy-components.tsx` | |
| `src/components/loading-skeleton.tsx` | |
| `src/components/template-card.tsx` | Diganti `features/templates/components/TemplateCard.tsx` |
| `src/components/template-form.tsx` | |
| `src/components/certificate/ScoreFontSettings.tsx` | |
| `src/components/ui/breadcrumb.tsx` | Primitive shadcn tidak dipakai (bisa ditambah lagi via CLI shadcn bila perlu) |
| `src/components/ui/enhanced-image.tsx` | |
| `src/components/ui/fast-preview-image.tsx` | |
| `src/components/ui/lazy-image.tsx` | |
| `src/components/ui/members-skeleton.tsx` | |
| `src/components/ui/simple-table.tsx` | |
| `src/components/ui/toggle-group.tsx` | Setelah dihapus, cek apakah `@radix-ui/react-toggle-group` masih dipakai |

Setelah A1, hapus juga baris komentar `{/* <LayoutStability /> */}` dan `{/* <ScrollbarVisibility /> */}` di `src/app/layout.tsx`.

### A2. Hook
`src/hooks/use-members-selection.ts`, `src/hooks/use-optimized-input.ts`, `src/hooks/use-performance-monitor.ts`

### A3. Library / util
| File | Catatan |
|---|---|
| `src/lib/cache/advanced-cache.ts` | Cache spekulatif |
| `src/lib/cache/global-render-state.ts` | |
| `src/lib/cache/template-cache.ts` | Pastikan `template-image-cache.ts`, `data-cache.ts`, `lightweight-render-cache.ts` **masih dipakai**; jangan ikut dihapus |
| `src/lib/offline/background-sync.ts` | Folder `offline/` jadi kosong, hapus foldernya |
| `src/lib/pwa/service-worker.ts` | Memanggil `/api/push/subscribe` yang tidak ada. Folder `pwa/` jadi kosong |
| `src/lib/realtime/optimistic-updates.ts` | Folder `realtime/` jadi kosong |
| `src/lib/render/certificate-render-fixed.ts` | Versi lain dari `certificate-render.ts` |
| `src/lib/utils/simple-certificate-render.ts` | Versi ketiga engine render |
| `src/lib/utils/unified-positioning.ts` | |
| `src/lib/utils/layer-migration.ts` | |
| `src/lib/utils/excel-column-mapping.ts` | Yang dipakai adalah `excel-mapping.ts` |
| `src/lib/utils/lazy-pdf.ts` | Satu-satunya pemakai `html2canvas` (lihat bagian E) |
| `src/lib/utils/prefetch-manager.ts` | |
| `src/lib/utils/react-optimizations.tsx` | |
| `src/lib/utils/test-percentage-conversion.ts` | File uji manual di dalam `src/` |
| `src/lib/debug/template-debug.ts` | Hanya dirujuk lewat komentar. `positioning-debug.ts` **tetap** (dipakai `CanvasEditor.tsx`) |

### A4. Supabase lama 🔒
| File | Catatan |
|---|---|
| `src/lib/supabase/server.ts` 🔒 | Membaca env `SUPABASE_SERVICE_ROLE` (salah nama) dan fallback ke anon key |
| `src/lib/supabase/email-whitelist.ts` 🔒 | Berisi update role dari client |
| `src/lib/supabase/storage.ts` | |
| `src/lib/supabase/scores.ts` | Tabel `scores` tidak dipakai UI. Biarkan tabelnya di DB, hapus kodenya |

### A5. Script di dalam `src/`
`src/scripts/migrate-uuid-to-xid.ts`: duplikat `scripts/migrate-uuid-to-xid.js` (yang dipakai `package.json`). Hapus folder `src/scripts/`.

---

## B. File backup, ganda, dan sisa eksperimen

| File | Alasan |
|---|---|
| `src/app/search/page_backup.tsx.bak` | Backup manual. Git sudah menyimpan riwayat |
| `src/app/api/profile/route_new.ts` 🔒 | Bukan route aktif (Next hanya membaca `route.ts`). Berisi pola IDOR yang sama |
| `next.config.ts` | Tidak dipakai, karena Next memilih `next.config.js` |
| `next.config.turbopack.ts` | Tidak dirujuk oleh apa pun |
| `public/debug-templates.html` 🔒 | Halaman debug yang ikut ter-deploy ke publik |
| `scripts/debug-templates.js` | Pasangan file di atas |
| `public/template/test.txt` | File uji. **Pertahankan** `public/template/.gitkeep` selama route upload lokal masih ada |
| `scripts/migrate-to-storage.ts` | Duplikat `.js` (yang dipakai `package.json`) |
| `public/vercel.svg`, `public/file.svg`, `public/globe.svg`, `public/window.svg` | Aset bawaan create-next-app, tidak dirujuk |
| `public/layout.css`, `public/main-app.css` | Tidak dirujuk |
| `src/app/b1.ico` | Tidak dirujuk (favicon memakai `public/favicon.png`) |
| `testsprite_tests/` | Hanya berisi `tmp/config.json` dari tool eksternal. Tambahkan ke `.gitignore` |

**Jangan dihapus**: `public/next.svg` dan `public/headerdark.png` (masih dirujuk), `public/favicon.png`, `public/manifest.json` (lihat bagian D).

---

## C. Data di dalam repo

| Path | Tindakan |
|---|---|
| `backups/` (`backup_templates_2025-11-11.json`, `backup_template.sql`, `migration_add_configured_dimensions.sql`) | Data backup tidak boleh ada di repo karena bisa memuat data tenant. Pindahkan ke penyimpanan backup terpisah (di luar git), lalu `git rm -r backups/` dan tambahkan `backups/` ke `.gitignore`. File `migration_add_configured_dimensions.sql`: jika migrasinya sudah diterapkan di DB, salin ke `migrations/` dengan nomor baru agar tercatat |

---

## D. Script maintenance

| Script | Status | Tindakan |
|---|---|---|
| `add-admin-whitelist.js`, `sync-auth-to-whitelist.js`, `regenerate-thumbnails.js`, `check-storage-status.js`, `clear-cache.js`, `analyze-bundle.js` | Dipakai di `package.json` | Pertahankan |
| `fix-build-errors.js` | Dipakai (`npm run fix`) | Tinjau isinya. Bila hanya menghapus cache, gabungkan dengan `clear-cache.js` |
| `migrate-to-storage.js`, `migrate-uuid-to-xid.js`, `migrate-templates-to-storage.js` | Migrasi sekali jalan | **Tanya user** apakah sudah dijalankan di production. Bila sudah: hapus (beserta script npm dan `README_MIGRATION.md`) |
| `validate-pwa.js` | PWA tidak aktif (`manifest.json` tidak dirujuk, service worker tidak terpakai) | Hapus beserta `pwa:*` di `package.json` jika PWA tidak direncanakan. Bila direncanakan, aktifkan dengan benar via `app/manifest.ts` |
| `test-all-protection.js`, `test-all-roles.js`, `test-role-protection.js`, `fix-and-monitor-role.js`, `check-whitelist-constraint.js`, `check-template-storage-status.js`, `verify-email-whitelist-table.js`, `list-members.js`, `setup-profile-storage.js`, `generate-icons.js`, `validate-optimizations.js` | Tidak terdaftar di `package.json` | Tinjau satu per satu. Yang masih berguna didaftarkan di `package.json`, sisanya dihapus |
| `check-email-whitelist.sql`, `fix-profile-storage-policy.sql` | SQL lepas | Pindah ke `scripts/sql/` (audit read-only) atau `migrations/` (perubahan) |

---

## E. Dependency

Jalankan setelah kelompok A selesai (beberapa paket baru menjadi tidak terpakai setelah file dihapus):

| Paket | Status | Tindakan |
|---|---|---|
| `@tanstack/react-query`, `@tanstack/react-query-devtools` | Tidak diimpor sama sekali | `npm uninstall` |
| `react-window`, `@types/react-window` | Tidak diimpor | `npm uninstall` |
| `html2canvas` | Hanya dipakai `lazy-pdf.ts` (dihapus di A3) | `npm uninstall` setelah A3 |
| `tw-animate-css` | Tidak diimpor (yang dipakai `tailwindcss-animate`) | `npm uninstall` |
| `@types/qrcode` | Ada di `dependencies` | Pindah ke `devDependencies` |
| `@radix-ui/react-toggle-group` | Cek setelah A1 | Hapus jika tidak ada pemakai |

Setelah selesai: `npm run build` dan `npm audit --omit=dev`. Perbarui README bagian Tech Stack (README menyebut TanStack Query, padahal tidak dipakai).

---

## F. `package.json` scripts

| Script | Masalah | Perbaikan |
|---|---|---|
| `dev:clean` | Memanggil `clean:win` (PowerShell) dan gagal di Linux/server | Ubah menjadi `npm run clean && npm run dev` (`clean` sudah lintas-OS via Node) |
| `clean:win`, `clean:unix` | Ganda dengan `clean` | Hapus keduanya |
| `analyze` | `set ANALYZE=true` adalah sintaks Windows, tidak berfungsi di Linux | `ANALYZE=true next build` (atau pakai paket `cross-env`) |
| `thumbnails:check` | Mengecek folder lokal yang sudah tidak dipakai | Hapus |
| `perf:test` | Sama dengan `perf:baseline` | Hapus salah satu |

---

## G. Konfigurasi & lain-lain

- `.gitignore`: tambahkan `CLAUDE.local.md`, `backups/`, `testsprite_tests/`, `public/generate/*.png`, `public/template/*` (kecuali `.gitkeep`).
- `migrations/`: nomor `006` dan `008` dipakai ganda. **Jangan ganti nama** file yang sudah diterapkan; catat urutan sebenarnya di [DATABASE.md](DATABASE.md). Migrasi baru mulai dari `009`.
- `src/app/categories/page.tsx`: halaman tidak ada di sidebar. Tanyakan ke user apakah masih dibutuhkan.
- Kode yang dikomentari dalam jumlah besar: cari dengan `grep -rnE "^\s*// (import|const|export|await) " src | wc -l`, lalu bersihkan saat file tersebut disentuh.
- Optimasi spekulatif (`setTimeout` berulang untuk `document.title`, prefetch agresif di sidebar): rapikan saat file disentuh, mengikuti [CODING_STANDARDS.md](CODING_STANDARDS.md) bagian 4.

---

## Hasil yang diharapkan

- ±40 file dan ±8.500 baris kode mati hilang. Tidak ada perubahan perilaku yang terlihat user.
- `src/lib/supabase/` hanya berisi `client.ts` + barrel yang akan dihapus pada migrasi struktur ([ARCHITECTURE.md](ARCHITECTURE.md) §5).
- 5–6 dependency hilang, sehingga bundle dan permukaan audit lebih kecil.
