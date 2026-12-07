# Standar Kode

Berlaku untuk semua kode baru dan kode lama yang disentuh ("tinggalkan file lebih rapi daripada saat ditemukan", tapi **jangan** refactor besar di PR yang tujuannya lain).

Aturan khusus area ada di `.claude/rules/`. Arsitektur dan penempatan file ada di [ARCHITECTURE.md](ARCHITECTURE.md). Keamanan ada di [SECURITY.md](SECURITY.md).

---

## 1. TypeScript

- **Tanpa `any` baru.** Data dari luar (body request, JSON, Excel, DB tanpa tipe) bertipe `unknown`, lalu divalidasi dengan `zod` atau dipersempit (`typeof`, `in`).
- **Tanpa `@ts-ignore` / `@ts-expect-error` baru** kecuali disertai komentar alasan + tautan issue.
- Tipe domain di `features/<x>/types.ts`. Tipe lintas fitur di `src/types/`. Jangan mendefinisikan ulang tipe yang sama di banyak file.
- Union literal, bukan string bebas: `type TemplateStatus = "draft" | "ready"`.
- Gunakan `satisfies` untuk objek konfigurasi, dan `as const` untuk daftar konstanta.
- Fungsi publik (diekspor) memiliki tipe return eksplisit.
- Hindari non-null assertion `!` pada env var. Ambil lewat helper yang melempar error jelas bila kosong (contoh: `getSupabaseAdmin()`).

## 2. Validasi & error

- **Validasi di batas sistem**: body/query API, hasil parse Excel, dan parameter URL (`[id]`, `[...slug]`). Pakai `zod` + `safeParse`.
- API route mengembalikan `NextResponse.json({ error: "<pesan umum>" }, { status })`. Kode status: 400 input salah, 401 belum login, 403 tidak berhak, 404 tidak ada, 409 konflik, 410 kedaluwarsa, 500 error server.
- Detail error (pesan DB, stack) hanya di `console.error` server. **Jangan** dikirim ke client.
- Di client, error ditampilkan lewat `toast.error(t("error.xxx"))`, bukan `alert()`.
- Jangan menelan error diam-diam (`catch {}`). Minimal `console.error` dengan konteks, atau beri komentar mengapa aman diabaikan.
- Lempar `Error` dengan pesan yang menjelaskan _apa_ yang gagal dan _untuk objek apa_ (`Failed to fetch template ${id}`).

## 3. Logging

- `console.log` hanya untuk debug sementara dan wajib dihapus sebelum commit.
- `console.error` / `console.warn` boleh di server dan client untuk kondisi tak terduga.
- **Dilarang** mencetak: token, password, isi env, email + role bersamaan, data pribadi peserta.
- Emoji di log (🚀 🔍) tidak perlu ditambah di kode baru.

## 4. React & Next.js

- Ikuti `.claude/rules/react-components.md` dan `.claude/rules/app-router.md`. Pedoman lengkap: [NEXTJS_BEST_PRACTICES.md](NEXTJS_BEST_PRACTICES.md).
- Server Component adalah default. Gunakan `"use client"` hanya bila butuh state, efek, atau event browser, dan taruh di komponen daun (_client island_).
- Data untuk Server Component diambil lewat `features/<x>/server.ts` (`server-only` + `cache()`), bukan `supabaseClient`.
- `params` / `searchParams` / `cookies()` / `headers()` selalu di-`await`. Ketik halaman dengan `PageProps<"/rute">`.
- Metadata halaman lewat `export const metadata` / `generateMetadata`, bukan `document.title`.
- 404 lewat `notFound()`, redirect lewat `redirect()`.
- **Pencarian & filter otomatis dengan debounce.** Input pencarian dan filter daftar tidak boleh mewajibkan user menekan Enter, tetapi **wajib di-debounce** agar tidak membebani server: `300–400 ms` untuk pencarian berbasis URL/server (seperti `ListSearchForm` dan `SearchHeroForm`, pakai `router.replace(..., { scroll: false })` dan lewati navigasi jika query sama) dan `150–200 ms` lewat `useDebounce` (`@/hooks/useDebounce`) untuk filter di memori client. Filter diskrit (`<select>`, checkbox) langsung diterapkan saat berubah, sedangkan tombol/Enter tetap bisa dipakai untuk submit instan.
- **Optimasi butuh bukti.** Jangan menambah `memo`, `useMemo`, `useCallback`, prefetch agresif, atau cache custom tanpa masalah performa yang terukur (React DevTools Profiler / Lighthouse). Kode lama punya banyak optimasi spekulatif. Jangan menirunya.
- Jangan membuat layer cache sendiri. Gunakan cache bawaan Next/browser atau satu solusi yang disepakati.
- Komponen > 300 baris atau hook > 250 baris dipecah.

## 5. Data & Supabase

- Ikuti `.claude/rules/supabase-and-database.md`.
- Baca/tulis dari client hanya lewat fungsi di `features/<x>/queries.ts` / `mutations.ts`, bukan `supabaseClient.from(...)` langsung di komponen.
- Pilih kolom secara eksplisit di query yang hasilnya ditampilkan publik.
- **Anti N+1**: jangan menjalankan query Supabase di dalam loop; batch dengan `.in()` + `mapInChunks(..., POSTGREST_IN_CHUNK, ...)` (`@/lib/utils/chunk`), gabungkan multi-phase write menjadi 1 `INSERT` bila aset sudah siap, buffer `upsert` massal, dan agregasi time-series dalam 1 query (detail lengkap di `.claude/rules/supabase-and-database.md`).
- Operasi multi-langkah yang harus atomik (generate nomor + insert) sebaiknya menjadi fungsi Postgres (RPC), bukan beberapa query dari client.

## 5b. Testing

- Fungsi murni baru atau yang diubah di `lib/` atau `service.ts` disertai `*.test.ts` (Vitest). Bug fix di fungsi murni dimulai dari test yang gagal.
- Perubahan halaman publik: jalankan `pnpm test:e2e`. Detail: [TESTING.md](TESTING.md).

## 6. Styling & UI

- Format kode otomatis dengan Prettier (`pnpm format`); jangan mengatur gaya manual.
- Tailwind utility + `cn()` dari `@/lib/utils` untuk class kondisional.
- **Halaman baru (`src/app/(site)/`) mengikuti [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md)**: hanya token (`bg-paper`, `text-ink`, `border-line`, `bg-brand-strong`, ...), tombol lewat `buttonStyles()`, tanpa `dark:` untuk warna, tanpa `gradient-primary`, tanpa CSS global baru.
- Kode di `(legacy)` dibekukan: perbaiki bug seperlunya, jangan ditiru.
- Komponen dasar memakai shadcn di `components/ui/` (dialog, sheet, select, ...). Warnanya otomatis mengikuti token di halaman baru. Jangan membuat dialog/select baru dari nol.
- Semua teks lewat i18n (`t("key")`). Key baru wajib ada di `id.ts` **dan** `en.ts`, dengan format `section.subKey`.
- Aksesibilitas: tombol ikon punya `aria-label`, input punya label, fokus keyboard terlihat, `prefers-reduced-motion` dihormati, kontras AA di terang + gelap. Halaman baru diuji axe di E2E ([DESIGN_SYSTEM.md §7](DESIGN_SYSTEM.md#7-aksesibilitas-wajib)).

## 7. Komentar & dokumentasi

- Komentar menjelaskan **mengapa**, bukan **apa**. Kode yang jelas tidak perlu dikomentari.
- JSDoc singkat untuk fungsi yang diekspor dari `lib/` dan `features/*/service.ts`.
- Kode yang dinonaktifkan **dihapus**, bukan dikomentari (contoh lama: `{/* <LayoutStability /> */}`). Git menyimpan riwayatnya.
- Perubahan perilaku yang penting dicatat di README / docs terkait pada PR yang sama.

## 8. Dependency

- Tambah paket baru hanya jika tidak bisa diselesaikan dengan yang sudah ada. Sebutkan alasannya di deskripsi PR.
- Cek sebelum menambah: lisensi, tanggal rilis terakhir, `pnpm audit`, dan ukuran bundle.
- Tipe (`@types/*`) masuk `devDependencies`.
- Hapus paket yang tidak lagi diimpor (cek dengan `grep -rn "from '<pkg>'" src scripts`).
- Upgrade Next.js / React / Supabase minimal sebulan sekali, atau segera bila ada advisory keamanan.

## 9. File & kode mati

- Tidak ada file `*.bak`, `*_backup.*`, `*_new.*`, `*-fixed.*`, `test-*.ts` di `src/`. Gunakan branch git untuk eksperimen.
- File yang tidak diimpor dari mana pun dihapus (deteksi dengan `pnpm find:unused`; riwayat pembersihan di [CLEANUP_PLAN.md](CLEANUP_PLAN.md)).
- Tidak ada folder `src/scripts/`. Script hanya ada di `scripts/<admin|storage|migrations|dev>/` (lihat [scripts/README.md](../scripts/README.md)).

## 10. Definition of Done (checklist PR)

- [ ] Kerja di branch, bukan `main`.
- [ ] `pnpm format:check`, `pnpm check` (typecheck + lint 0 error + unit test), dan `pnpm build` lolos. Halaman publik disentuh: `pnpm test:e2e` juga lolos.
- [ ] Fungsi murni baru/diubah punya unit test.
- [ ] Route API yang disentuh: ada cek auth dan validasi input, diuji tanpa token (401) dan dengan user tenant lain (403).
- [ ] Teks UI baru ada di `id.ts` + `en.ts`.
- [ ] File baru ada di folder yang benar ([ARCHITECTURE.md §3](ARCHITECTURE.md#3-mau-menaruh-kode-baru-lihat-tabel-ini)) dengan nama sesuai konvensi.
- [ ] Tidak ada `console.log`, kode yang dikomentari, file backup, atau secret.
- [ ] Alur yang terdampak diuji manual di light + dark mode dan layar mobile.
- [ ] Dokumentasi (README/docs/CLAUDE.md) diperbarui bila perilaku, perintah, atau struktur berubah.
