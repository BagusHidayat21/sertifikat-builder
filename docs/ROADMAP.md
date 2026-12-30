# Roadmap Pematangan Certivo

Rancangan bertahap agar Certivo menjadi aplikasi Next.js 16 yang matang: server-first, aman secara default, teruji, dan mudah dirawat. Setiap fase bisa di-merge sendiri dan tidak merusak fase sebelumnya. Kerjakan berurutan kecuali disebut lain.

Status per **30 Desember 2026**.

| Fase | Tema                                                                                | Status                                                                                   |
| ---- | ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| 1    | Fondasi: config, DAL server, file konvensi, SSR halaman verifikasi, test            | **Selesai** (branch `refactor/nextjs16-foundation`)                                      |
| R    | **Redesign frontend** dari nol, halaman demi halaman (R1–R6, lihat di bawah)        | **R1–R5 selesai; R6 hampir selesai** (tinggal migrasi Tailwind 4)                        |
| 2    | i18n di server + SSR halaman publik + lokalisasi global (`DEFAULT_LANGUAGE = "en"`) | **Selesai** (`ecert-language` + `Accept-Language`, `TimezoneSync`, `lib/i18n/format.ts`) |
| 3    | Session di cookie (`@supabase/ssr`), guard dashboard di server, Server Actions      | **Selesai** (branch `feat/dashboard-v2`, [ADR 0007](adr/0007-session-in-cookies.md))     |
| 4    | Cache Components & buang cache client                                               | Sebagian (`lib/cache/` sudah dihapus; `cacheComponents` masih rencana)                   |
| 5    | Kualitas berkelanjutan (lint, compiler, CSP, observability, data)                   | Sebagian besar selesai (lihat rincian di bawah)                                          |
| M    | Transformasi Commercial SaaS (M1–M7)                                                | **M1–M5 selesai**; M6–M7 terencana — lihat [SAAS_BLUEPRINT.md](SAAS_BLUEPRINT.md)        |
| 6    | Custom subdomain & custom domain per organisasi (white-label ala Vercel)            | Terencana                                                                                |

Keputusan yang mendasari: [docs/adr/](adr/). Pedoman teknis: [NEXTJS_BEST_PRACTICES.md](NEXTJS_BEST_PRACTICES.md).

---

## Redesign frontend (R1–R6)

**Tujuan:** seluruh tampilan dibangun ulang dengan design system baru ([DESIGN_SYSTEM.md](DESIGN_SYSTEM.md)), server-first, dan mudah dirawat. Halaman baru tinggal di root layout `(site)`, halaman lama di `(legacy)` sampai dipindah ([ADR 0006](adr/0006-two-root-layouts-for-redesign.md)). Aturan baru mengalahkan pola lama ([CLAUDE.md](../CLAUDE.md#frontend-baru-aturan-yang-berlaku)).

| Fase | Isi                                                                                                                                                                                                                                                                                                                                                                                           | Status                                                                                                                                                     |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1   | Fondasi: root `(site)`, token warna, font, shell (header/footer), bahasa dari cookie, landing `/`, OG image, E2E + axe                                                                                                                                                                                                                                                                        | **Selesai**                                                                                                                                                |
| R2   | `/about` dan `/faq` ditulis ulang di `(site)` (tanpa statistik). `/categories` dihapus dan dialihkan ke `/search` (308). `features/info` dihapus                                                                                                                                                                                                                                              | **Selesai**                                                                                                                                                |
| R3   | `/search` publik dirender di server (nomor persis atau tautan langsung membuka `/cek`, hasil nama berhalaman). `/cek` dan `/c/redirect` di `(site)`. `/certificate/*` dialihkan ke `/cek/*` (308)                                                                                                                                                                                             | **Selesai**                                                                                                                                                |
| R4   | Halaman `/masuk`, `/daftar`, `/lupa-sandi`, `/atur-ulang-sandi`, `/auth/callback`, `/invite/[token]` di route group `(site)/(auth)`. `LoginModal` dihapus. Onboarding organisasi pertama di `/dashboard`                                                                                                                                                                                      | **Selesai**                                                                                                                                                |
| R5   | Dashboard baru di `(site)/(app)`, per organisasi (`/org/[org]/…`), berpusat pada **batch penerbitan**. Langkah:<br>D0 session cookie;<br>D1 shell, pemilih organisasi, ringkasan;<br>D2 template, editor, unduh template Excel;<br>D3 batch (wizard, cek data, ZIP, email massal);<br>D4 sertifikat;<br>D5 penerima;<br>D6 ringkasan lengkap;<br>D7 tim, pengaturan, akun;<br>D8 hapus legacy | **Selesai** (migrasi RPC scaling lokal `20261222010323_audit_scaling_rpcs.sql` menunggu penerapan ke server)                                               |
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

> **Status:** selesai. `DEFAULT_LANGUAGE = "en"` di `src/contexts/language/config.ts`; `getLanguage()` memeriksa cookie `ecert-language` lalu header `Accept-Language`. `TimezoneSync` + `src/lib/i18n/format.ts` menangani timezone & format angka/tanggal dinamis. Langkah 1–6 selesai seluruhnya.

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

1. Hapus segment config yang tidak kompatibel: `export const runtime` di `api/send-certificate` (Node sudah default; `api/generate-single-thumbnail` sudah dihapus).
2. Aktifkan `cacheComponents: true` + `partialPrefetching: true` di `next.config.js`.
3. Data publik yang jarang berubah (statistik `/about`, kategori, sertifikat publik per nomor) memakai `"use cache"` + `cacheLife(...)` + `cacheTag("certificate:<no>")`. Invalidasi dari mutasi dengan `updateTag` / `revalidateTag(tag, "max")`.
4. Bagian yang membaca cookie/session dibungkus `<Suspense>`.
5. ~~Buang `src/lib/cache/data-cache.ts` dan `request-deduplication.ts`~~: selesai dihapus.
6. Kalau Next 16.x membawa skill resmi `next-cache-components-adoption`, skill itu bisa dipakai sebagai panduan, tetapi baca isinya dulu (lihat [ADR 0005](adr/0005-official-nextjs-skills-not-vendored.md)).

Selesai bila: `pnpm build` menunjukkan rute publik sebagai ◐ (partial prerender) atau ○, dan tidak ada lagi cache buatan sendiri di client.

---

## Fase 5 — Kualitas berkelanjutan (paralel)

Urut dari yang paling bermanfaat:

| #    | Pekerjaan                                                                   | Catatan                                                                                                                                                                                                                            |
| ---- | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 5.1  | **Nomor sertifikat di database**                                            | `next_certificate_seq()` aktif; `allocate_certificate_seq_batch()` sudah ada di `20261222010323_audit_scaling_rpcs.sql` (menunggu verifikasi Docker & apply prod) ([CERTIFICATE_NUMBERING.md](CERTIFICATE_NUMBERING.md))           |
| 5.2  | ~~Lint warning → 0, aturan `react-hooks/*` & `no-explicit-any` ke `error`~~ | **Selesai**: seluruh 7 aturan React Compiler & strict TS aktif pada `"error"` (0 error, 0 warning) di `eslint.config.mjs`                                                                                                          |
| 5.3  | Pecah file besar                                                            | Sebagian besar selesai (`useCertificateGenerate` sudah dipecah ke `generation/*`, `render-assets.ts`, dan `actions/*`)                                                                                                             |
| 5.4  | React Compiler (`reactCompiler: true` + `babel-plugin-react-compiler`)      | Aturan lint compiler sudah `"error"` (0 error); pengaktifan plugin dapat dilakukan terpisah                                                                                                                                        |
| 5.5  | ~~Thumbnail template ke Supabase Storage~~                                  | **Selesai**: diunggah ke `templates/thumbnails/...` via `src/lib/render/template-thumbnail.ts` dan `api/regenerate-thumbnails`                                                                                                     |
| 5.6  | CSP dengan nonce di `proxy.ts`                                              | Belum. Mulai dengan `Content-Security-Policy-Report-Only`. Perlu menangani skrip tema inline                                                                                                                                       |
| 5.7  | Observability                                                               | `src/instrumentation.ts` sudah aktif memvalidasi env via `src/lib/env.ts`; integrasi `onRequestError`/Sentry belum                                                                                                                 |
| 5.8  | E2E di CI                                                                   | Job manual (`when: manual`) terhadap project Supabase uji. Tambah alur login dan generate                                                                                                                                          |
| 5.9  | Tailwind 4                                                                  | Tersisa dari R6. `(legacy)` dan `globals.css` sudah dihapus sehingga migrasi siap dikerjakan                                                                                                                                       |
| 5.10 | ~~Validasi env saat start~~                                                 | **Selesai**: `src/lib/env.ts` (zod + `env.test.ts`), dipanggil dari `src/instrumentation.ts`                                                                                                                                       |
| 5.11 | Pre-commit hook ringan                                                      | `lint-staged` + Prettier pada file yang berubah (opsional, sepakati tim dulu)                                                                                                                                                      |
| 5.12 | ~~Dockerfile~~                                                              | Selesai: Dockerfile dihapus (tidak dipakai CI, port berbeda). Bila kelak butuh image, buat ulang dengan `output: "standalone"` + pnpm                                                                                              |
| 5.13 | ~~Nomor migrasi ganda & skrip baseline~~                                    | Selesai (`adopt-supabase-baseline.sql` sudah dihapus). Sisa: terapkan `20261222010323_audit_scaling_rpcs.sql` setelah verifikasi Docker; jalankan `pnpm db:test` di CI bila runner punya Docker; tipe DB dari `supabase gen types` |

---

## Fase 6 — Custom Subdomain & Domain per Organisasi (White-Label ala Vercel)

**Tujuan:** Mendukung subdomain Certivo maupun custom domain milik institusi (mis. `certivo.um.ac.id`) yang tetap dilayani oleh satu server Certivo ala Vercel, sekaligus membuat seluruh tautan verifikasi, QR code, dan email penerbitan otomatis mengikuti domain/subdomain aktif organisasi tersebut.

Langkah:

1. **Skema & migrasi `tenant_domains`:** kolom `tenant_id`, `hostname` (unique, lowercase), `kind` (`subdomain` | `custom_domain`), `status` (`pending` | `verifying` | `active` | `failed`), `verification_token`, `verified_at`, `is_primary`. Atur RLS untuk owner tenant dan platform admin. Verifikasi kepemilikan via DNS `CNAME` (+ opsional record `TXT`).
2. **Resolusi `Host` di `src/proxy.ts`:** petakan hostname aktif ke tenant (hanya hostname berstatus `active` di database) untuk portal publik (`/verify/...`, `/search`, `/c/redirect/...`) dan branding organisasi.
3. **URL, QR, dan email dinamis per tenant:** buat helper `getTenantBaseUrl(tenant)` (fallback ke `getSiteUrl()`) dan gunakan saat pembuatan QR, tautan verifikasi, tombol bagikan, serta email penerbitan agar URL sesuai domain organisasi (mis. `https://certivo.um.ac.id/verify/...`).
4. **Infra & TLS (DevOps):** siapkan reverse proxy (Caddy on-demand TLS / NPM / Cloudflare for SaaS) yang meneruskan header `Host` asli ke server Certivo dan menerbitkan sertifikat SSL otomatis hanya untuk domain yang sudah terverifikasi.
5. **UI Pengaturan Domain & Moderasi:** halaman pengaturan domain di `/org/[org]/settings` (request/tambah domain, instruksi DNS `CNAME`/`TXT`, cek status verifikasi, pilih domain utama) serta pengawasan di `/admin/tenants`.

Catatan keamanan:

- Validasi ketat hostname terhadap domain reserved/internal dan IP literal.
- Cegah _Host header injection_ dengan hanya memercayai hostname yang terdaftar dan berstatus `active` di database (fallback ke domain utama bila tidak cocok).
- Tahap awal fokus pada custom domain untuk portal publik/verifikasi, sementara sesi login dashboard tetap aman di domain utama `certivo.cloud`.

---

## Cara memakai roadmap ini

- Ambil satu baris/fase → buat branch (`refactor/i18n-server`, `feat/cookie-session`, …).
- Keputusan besar yang muncul di tengah jalan dicatat sebagai ADR baru di `docs/adr/`.
- Perbarui tabel status di atas dan bagian "Kondisi saat ini" di NEXTJS_BEST_PRACTICES.md pada PR yang menyelesaikan fase.
