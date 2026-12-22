# Roadmap Pematangan Certify

Rancangan bertahap agar Certify menjadi aplikasi Next.js 16 yang matang: server-first, aman secara default, teruji, dan mudah dirawat. Setiap fase bisa di-merge sendiri dan tidak merusak fase sebelumnya. Kerjakan berurutan kecuali disebut lain.

Status per **2 Desember 2026**.

| Fase | Tema                                                                           | Status                                                                               |
| ---- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| 1    | Fondasi: config, DAL server, file konvensi, SSR halaman verifikasi, test       | **Selesai** (branch `refactor/nextjs16-foundation`)                                  |
| R    | **Redesign frontend** dari nol, halaman demi halaman (R1–R6, lihat di bawah)   | **R1 selesai** (branch `feat/redesign-landing`)                                      |
| 2    | i18n di server + SSR halaman publik lain                                       | Sebagian: cookie + `getT()` selesai, sisanya ikut fase R                             |
| 3    | Session di cookie (`@supabase/ssr`), guard dashboard di server, Server Actions | **Selesai** (branch `feat/dashboard-v2`, [ADR 0007](adr/0007-session-in-cookies.md)) |
| 4    | Cache Components & buang cache client                                          | Rencana                                                                              |
| 5    | Kualitas berkelanjutan (lint, compiler, CSP, observability, data)              | Berjalan paralel                                                                     |

Keputusan yang mendasari: [docs/adr/](adr/). Pedoman teknis: [NEXTJS_BEST_PRACTICES.md](NEXTJS_BEST_PRACTICES.md).

---

## Redesign frontend (R1–R6)

**Tujuan:** seluruh tampilan dibangun ulang dengan design system baru ([DESIGN_SYSTEM.md](DESIGN_SYSTEM.md)), server-first, dan mudah dirawat. Halaman baru tinggal di root layout `(site)`, halaman lama di `(legacy)` sampai dipindah ([ADR 0006](adr/0006-two-root-layouts-for-redesign.md)). Aturan baru mengalahkan pola lama ([CLAUDE.md](../CLAUDE.md#frontend-baru-aturan-yang-berlaku)).

| Fase | Isi                                                                                                                                                                                                                                                                                                                                                                                           | Status                                                                                                                      |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| R1   | Fondasi: root `(site)`, token warna, font, shell (header/footer), bahasa dari cookie, landing `/`, OG image, E2E + axe                                                                                                                                                                                                                                                                        | **Selesai**                                                                                                                 |
| R2   | `/about` dan `/faq` ditulis ulang di `(site)` (tanpa statistik). `/categories` dihapus dan dialihkan ke `/search` (308). `features/info` dihapus                                                                                                                                                                                                                                              | **Selesai**                                                                                                                 |
| R3   | `/search` publik dirender di server (nomor persis atau tautan langsung membuka `/cek`, hasil nama berhalaman). `/cek` dan `/c/redirect` di `(site)`. `/certificate/*` dialihkan ke `/cek/*` (308)                                                                                                                                                                                             | **Selesai**                                                                                                                 |
| R4   | Halaman `/masuk`, `/daftar`, `/lupa-sandi`, `/atur-ulang-sandi`, `/auth/callback`, `/invite/[token]` di route group `(site)/(auth)`. `LoginModal` dihapus. Onboarding organisasi pertama di `/dashboard`                                                                                                                                                                                      | **Selesai**                                                                                                                 |
| R5   | Dashboard baru di `(site)/(app)`, per organisasi (`/org/[org]/…`), berpusat pada **batch penerbitan**. Langkah:<br>D0 session cookie;<br>D1 shell, pemilih organisasi, ringkasan;<br>D2 template, editor, unduh template Excel;<br>D3 batch (wizard, cek data, ZIP, email massal);<br>D4 sertifikat;<br>D5 penerima;<br>D6 ringkasan lengkap;<br>D7 tim, pengaturan, akun;<br>D8 hapus legacy | **Selesai** (migrasi RPC scaling lokal `20261222010323_audit_scaling_rpcs.sql` menunggu penerapan ke server) |
| R6   | Hapus `(legacy)`, `globals.css`, `components/layout/`, `ThemeContext`, `ModalContext`; satu root layout lagi; migrasi Tailwind 4                                                                                                                                                                                                                                                              | **Hampir selesai**: `(legacy)`, `components/layout/`, `ThemeContext`, `ModalContext`, `lib/cache/`, `lib/debug/` sudah dihapus; tinggal migrasi Tailwind 4 |

Setiap fase: halaman dipindah dengan `git mv` ke `(site)`, ditulis ulang sesuai design system, diberi E2E + axe, lalu komponen lama yang tidak terpakai dihapus (`pnpm find:unused`).

Selesai bila: `(legacy)` tidak ada lagi, axe bersih di semua halaman publik, dan `pnpm build` tanpa CSS lama.

---

## Fase 1 — Fondasi (selesai)

- `typescript.ignoreBuildErrors` dihapus; `typedRoutes` aktif; `typecheck` menjalankan `next typegen`.
- `server-only`, `lib/supabase/server.ts`, DAL `features/verification/server.ts`.
- `not-found`, `global-error`, `error` per route group, `robots.ts`, `sitemap.ts`, `metadataBase`.
- `/cek`, `/certificate`: Server Component + `generateMetadata` + 404 asli. `/c/redirect`: `redirect()` di server.
- `/about`, `/faq`, `/categories`: metadata statis.
- Vitest (72 test) + Playwright smoke. CI menjalankan lint/typecheck/test di setiap branch.
- CLAUDE.md, docs, `.claude/rules`, `.claude/skills`, ADR.

---

## Fase 2 — i18n di server & SSR halaman publik

**Tujuan:** server tahu bahasa pengguna, sehingga `<html lang>`, judul, dan konten publik bisa dirender di server dalam bahasa yang benar.

> **Status:** langkah 1–5 selesai untuk semua halaman tamu (R1–R4). Cookie `ecert-language` (default `id`, tanpa `Accept-Language`, karena banyak pengguna Indonesia memakai browser berbahasa Inggris), `getLanguage()`/`getT()`, kamus bertipe. Langkah 4–6 dikerjakan saat halamannya pindah ke `(site)` (R2, R3, R5).

Langkah:

1. Simpan pilihan bahasa di **cookie** `ecert-language` (tetap tulis localStorage untuk kompatibilitas selama satu rilis). `LanguageProvider` menerima `initialLanguage` dari server.
2. `src/contexts/language/server.ts` (`server-only`): `getLanguage()` membaca `cookies()`, lalu fallback ke `Accept-Language`, lalu `id`. `getT()` mengembalikan `t()` server dari kamus `id.ts` / `en.ts` yang sudah ada.
3. Root layout: `<html lang={await getLanguage()}>`. Membaca cookie membuat semua rute dinamis; terima ini sekarang dan perbaiki dengan Suspense/PPR di fase 4.
4. Judul yang dilokalkan: `generateMetadata` memakai `getT()` untuk `/about`, `/faq`, `/categories`, `/cek`.
5. SSR halaman publik lain:
   - `/about`: statistik dihitung di server lewat `features/info/server.ts` (anon). Animasi framer-motion tetap di island.
   - `/`: selesai di R1.
   - `/search`: hasil awal dirender dari `searchParams`; filter dan dialog tetap client.
6. Hapus sisa `document.title` di halaman dashboard (7 file): pindah ke `metadata` di `page.tsx` server tipis.

Risiko: hydration mismatch bila server dan client memakai bahasa berbeda (pastikan `initialLanguage` dipakai sebagai state awal); semua rute menjadi dinamis (beban server naik sedikit, PM2 cluster 2 instance cukup).

Selesai bila: tab judul mengikuti bahasa, `curl` ke `/faq` dengan cookie `id` mengembalikan teks Indonesia, E2E mencakup kedua bahasa.

---

## Fase 3 — Session di cookie & dashboard di server

**Tujuan:** server mengenali pengguna, sehingga otorisasi dashboard bisa dilakukan di server, mutasi bisa memakai Server Actions, dan `authFetch` tidak lagi wajib.

Langkah:

1. Pasang `@supabase/ssr`. Client browser memakai `createBrowserClient` (session di cookie). Server memakai `createServerClient` dengan `cookies()`.
2. `src/proxy.ts`: hanya **me-refresh** token session (pola resmi Supabase). Tetap bukan lapisan otorisasi.
3. Migrasi session: saat pertama kali memuat versi baru, pindahkan session dari localStorage ke cookie (atau minta login ulang sekali, dengan pengumuman ke pengguna).
4. DAL dengan identitas: `src/lib/auth/session.ts` (`server-only`) berisi `getCurrentUser = cache(...)` (memakai `auth.getUser()`, bukan `getSession()`) dan `requireTenantMember(tenantId)`.
5. `src/app/(dashboard)/layout.tsx` (server): redirect ke login bila tidak ada user. Halaman dashboard mengambil data awal di server lewat `features/<x>/server.ts` dengan client ber-session (RLS sebagai user).
6. Mutasi baru memakai Server Actions (`features/<x>/actions.ts`, `"use server"`). Setiap action: cek user → zod → cek keanggotaan tenant → tulis → `updateTag()` / `refresh()`. Route handler lama tetap berjalan untuk `scripts/` dan klien lain.
7. Pertimbangkan `authInterrupts` (`forbidden()`, `unauthorized()`) untuk halaman 401/403.

Risiko: ini perubahan terbesar. Kerjakan di branch sendiri, uji login email + Google + GitHub, dan siapkan rollback (flag env untuk kembali ke localStorage selama masa transisi). Ikuti [SECURITY.md](SECURITY.md): batas keamanan tetap keanggotaan tenant.

Selesai bila: dashboard tidak menampilkan konten sama sekali tanpa login, bahkan dengan JavaScript dimatikan; `test:rls` dan E2E login lolos.

---

## Fase 4 — Cache Components

**Tujuan:** halaman cepat dengan static shell + streaming, dan cache yang terkontrol di server, bukan di browser.

Langkah:

1. Hapus segment config yang tidak kompatibel: `export const runtime` di `api/send-certificate` dan `api/generate-single-thumbnail` (Node sudah default).
2. Aktifkan `cacheComponents: true` + `partialPrefetching: true` di `next.config.js`.
3. Data publik yang jarang berubah (statistik `/about`, kategori, sertifikat publik per nomor) memakai `"use cache"` + `cacheLife(...)` + `cacheTag("certificate:<no>")`. Invalidasi dari mutasi dengan `updateTag` / `revalidateTag(tag, "max")`.
4. Bagian yang membaca cookie/session dibungkus `<Suspense>`.
5. Buang `src/lib/cache/data-cache.ts` dan `request-deduplication.ts` setelah tidak ada pemakai.
6. Kalau Next 16.x membawa skill resmi `next-cache-components-adoption`, skill itu bisa dipakai sebagai panduan, tetapi baca isinya dulu (lihat [ADR 0005](adr/0005-official-nextjs-skills-not-vendored.md)).

Selesai bila: `pnpm build` menunjukkan rute publik sebagai ◐ (partial prerender) atau ○, dan tidak ada lagi cache buatan sendiri di client.

---

## Fase 5 — Kualitas berkelanjutan (paralel)

Urut dari yang paling bermanfaat:

| #    | Pekerjaan                                                                           | Catatan                                                                                                                                                                                                                                                                                                                                        |
| ---- | ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 5.1  | **Nomor sertifikat di database**                                                    | Fungsi Postgres (RPC) yang mengunci dan menghasilkan `certificate_no` + `check_number` secara atomik. Menutup risiko bentrok saat generate bersamaan ([CERTIFICATE_NUMBERING.md](CERTIFICATE_NUMBERING.md))                                                                                                                                    |
| 5.2  | Lint warning → 0, lalu aturan `react-hooks/*` dan `no-explicit-any` naik ke `error` | Baseline: 71 warning (semua di kode lama)                                                                                                                                                                                                                                                                                                      |
| 5.3  | Pecah file besar                                                                    | `useCertificateGenerate` (700), `CanvasEditor` (771), `useConfigurePage` (631), `useSearchCore` (624), `text-render` (570). Batas: komponen ≤300, hook ≤250 baris                                                                                                                                                                              |
| 5.4  | React Compiler (`reactCompiler: true` + `babel-plugin-react-compiler`)              | Setelah 5.2, karena warning `react-hooks` adalah pelanggaran aturan compiler. Lalu buang `useMemo`/`useCallback` spekulatif                                                                                                                                                                                                                    |
| 5.5  | Thumbnail template ke Supabase Storage                                              | Sekarang ditulis ke `public/template/` dan hilang setiap deploy                                                                                                                                                                                                                                                                                |
| 5.6  | CSP dengan nonce di `proxy.ts`                                                      | Mulai dengan `Content-Security-Policy-Report-Only`. Perlu menangani skrip tema inline                                                                                                                                                                                                                                                          |
| 5.7  | Observability                                                                       | `instrumentation.ts` dengan `onRequestError` → log terstruktur atau Sentry. `after()` untuk kirim email/log tanpa menahan respons                                                                                                                                                                                                              |
| 5.8  | E2E di CI                                                                           | Job manual (`when: manual`) terhadap project Supabase uji. Tambah alur login dan generate                                                                                                                                                                                                                                                      |
| 5.9  | Tailwind 4                                                                          | Dikerjakan di fase R6, setelah `globals.css` lama dihapus. Migrasi dengan `@tailwindcss/upgrade`, sekalian menutup advisory dev-dependency                                                                                                                                                                                                     |
| 5.10 | Validasi env saat start                                                             | `src/lib/env.ts` dengan zod: server gagal start dengan pesan jelas bila env wajib kosong                                                                                                                                                                                                                                                       |
| 5.11 | Pre-commit hook ringan                                                              | `lint-staged` + Prettier pada file yang berubah (opsional, sepakati tim dulu)                                                                                                                                                                                                                                                                  |
| 5.12 | ~~Dockerfile~~                                                                      | Selesai: Dockerfile dihapus (tidak dipakai CI, port berbeda). Bila kelak butuh image, buat ulang dengan `output: "standalone"` + pnpm                                                                                                                                                                                                          |
| 5.13 | ~~Nomor migrasi ganda~~                                                             | Selesai: migrasi diganti baseline Supabase CLI di `supabase/` + pgTAP. Sisa: adopsi di production ([DATABASE.md §5.2](DATABASE.md#52-sekali-saja-adopsi-baseline-di-database-yang-sudah-ada)), lalu hapus `scripts/sql/adopt-supabase-baseline.sql`; jalankan `pnpm db:test` di CI bila runner punya Docker; tipe DB dari `supabase gen types` |

---

## Cara memakai roadmap ini

- Ambil satu baris/fase → buat branch (`refactor/i18n-server`, `feat/cookie-session`, …).
- Keputusan besar yang muncul di tengah jalan dicatat sebagai ADR baru di `docs/adr/`.
- Perbarui tabel status di atas dan bagian "Kondisi saat ini" di NEXTJS_BEST_PRACTICES.md pada PR yang menyelesaikan fase.
