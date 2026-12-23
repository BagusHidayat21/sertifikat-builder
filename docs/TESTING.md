# Testing

Empat lapis pengujian, dari yang paling murah:

| Lapis              | Alat                         | Menguji                                                                                                                             | Jalan di CI                                                            |
| ------------------ | ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Unit               | Vitest (`pnpm test`)         | Fungsi murni (60 file `*.test.ts`, 424 test): `lib/`, `features/*/service.ts`, parser, formatter, keamanan path/HTML                | Ya, setiap branch/MR                                                   |
| E2E smoke          | Playwright (`pnpm test:e2e`) | Halaman publik lewat build production: status HTTP, judul, 404, SSR sertifikat, robots/sitemap                                      | Belum (butuh browser + DB)                                             |
| Database (pgTAP)   | `pnpm db:test`               | 9 file test (`00_conventions`–`08_audit_scaling_rpcs`): konvensi, isolasi tenant, akses publik, trigger, storage, RBAC M2, RPC scaling | Belum (runner butuh Docker)                                            |
| Keamanan lewat API | `pnpm test:rls`              | RLS, eskalasi role, dan storage lewat REST dengan token sungguhan, terhadap stack lokal atau project uji                            | Tidak (manual, lihat [DATABASE.md §7](DATABASE.md#7-menguji-keamanan)) |

Ditambah pemeriksaan statis: `pnpm typecheck` dan `pnpm lint`. Gabungan cepat: `pnpm check`.

---

## 1. Unit test (Vitest)

- Config: [vitest.config.mts](../vitest.config.mts) (environment `node`, alias `@/` dari tsconfig).
- Letak: di samping file yang diuji, `nama.test.ts`. Contoh: `src/lib/security/safe-path.test.ts`.
- Import eksplisit: `import { describe, expect, it } from "vitest";` (tanpa globals).
- Perintah:
  ```bash
  pnpm test               # sekali jalan (dipakai CI)
  pnpm test:watch     # mode watch saat mengembangkan
  pnpm test:coverage  # laporan coverage lib/ + service.ts di coverage/
  ```

**Wajib ditulis** saat:

- menambah atau mengubah fungsi murni di `src/lib/**` atau `features/*/service.ts`;
- memperbaiki bug di fungsi murni. Tulis test yang gagal dulu, lalu perbaiki. Contoh: `parseXID` membaca 11 karakter, padahal timestamp base36 hanya 8;
- menyentuh kode keamanan (`safe-path`, `html`, validasi zod). Sertakan kasus serangan (`../`, CRLF, `<script>`).

**Tidak** diuji di Vitest: komponen React, hook yang memanggil Supabase, dan route handler yang memanggil DB. Itu bagian E2E, atau dipisah dulu menjadi fungsi murni yang bisa diuji.

Fake timer untuk kode berbasis waktu: `vi.useFakeTimers(); vi.setSystemTime(new Date("2026-01-01"))`, lalu `vi.useRealTimers()` di `afterEach`.

## 2. E2E smoke (Playwright)

- Config: [playwright.config.ts](../playwright.config.ts). Test: `e2e/*.spec.ts`. Browser: Chromium.
- Pasang browser sekali per mesin: `pnpm exec playwright install chromium`.

Cara menjalankan:

```bash
# A. Otomatis: build + start di port 3100 (butuh .env.local berisi Supabase)
pnpm test:e2e

# B. Ke server yang sudah jalan (lebih cepat saat iterasi)
pnpm build && pnpm exec next start -p 3123 &
E2E_BASE_URL=http://localhost:3123 pnpm test:e2e

# C. Termasuk sertifikat sungguhan (SSR + noindex)
E2E_BASE_URL=http://localhost:3123 E2E_CERT_NO="NOMOR/SERTIFIKAT/YANG/ADA" pnpm test:e2e
```

- `E2E_CERT_NO` harus nomor sertifikat yang ada di database tujuan. Tanpa variabel ini, test itu di-_skip_.
- `E2E_LOGIN_EMAIL` + `E2E_LOGIN_PASSWORD`: akun untuk test dashboard. Di stack lokal pakai akun seed (`owner@certify.local` / `certify-local-dev`). Tanpa keduanya, test yang butuh login di-_skip_. Jangan memakai akun sungguhan.
- Jangan menjalankan E2E yang **menulis** data ke database production. Smoke test saat ini hanya membaca.
- Laporan gagal: `playwright-report/` dan `test-results/` (di-gitignore). Trace aktif saat retry pertama.

Yang sudah dicakup:

- `/` (`e2e/landing.spec.ts`):
  - teks dirender di server (default bahasa Inggris, cookie `ecert-language=id` → Indonesia), plus JSON-LD;
  - tombol ganti bahasa menyimpan cookie `ecert-language`;
  - form cek sertifikat → `/search?q=…`;
  - "Try free" / "Coba gratis" membuka halaman `/register` (juga dari menu ponsel);
  - tidak ada scroll horizontal di 375 px, menu ponsel berfungsi dan tidak menggeser posisi scroll;
  - **axe** (`@axe-core/playwright`, WCAG 2 A/AA): tidak ada pelanggaran `serious`/`critical`, di mode terang dan gelap.
- Halaman tamu (`e2e/guest-pages.spec.ts`):
  - `/faq`, `/about`, `/search`: status 200, `<title>` dan `h1` benar, axe di dua tema;
  - header menandai halaman aktif (`aria-current`), footer ponsel tetap berdampingan;
  - `/categories` → `/search` dan `/certificate/x` / `/cek/x` → `/verify/x` (308);
  - `/search`: kata kunci terlalu pendek, nomor tidak ditemukan (+ `noindex`), tautan tidak dikenal, nama tanpa hasil (kata kunci ditampilkan ulang + panduan letak nomor), form jalan tanpa JavaScript. Pembersihan kata kunci dan filter `or` diuji di `features/search/service.test.ts`;
  - URL tak dikenal → 404 dari `global-not-found.tsx`; `robots.txt`, `sitemap.xml`.
- Auth (`e2e/auth.spec.ts`): `/login`, `/register`, `/forgot-password`, `/reset-password` render; validasi form sebelum mengirim; `?next=` hanya menerima path di situs ini; axe di dua tema.
- Verifikasi (`e2e/verification.spec.ts`):
  - `/verify/<tidak-ada>` → 404 + `noindex`; `/c/redirect/<tidak-ada>` → 404;
  - `/verify/<ada>` → 200, nomor sertifikat ada di HTML sebelum JavaScript jalan (bukti SSR), `noindex`; `/search?q=<nomor persis>` langsung membuka `/verify/<nomor>` (butuh `E2E_CERT_NO`).
- Dashboard (`e2e/app.spec.ts`, login helper di `e2e/support/session.ts`):
  - tanpa login, `/dashboard`, `/account`, `/my-certificates`, dan `/org/…` → 307 ke `/login?next=…`, juga tanpa JavaScript;
  - dengan akun uji: login membuka organisasi, menu menandai halaman aktif, organisasi orang lain → 404, daftar organisasi lewat pemilih, axe di dua tema.

Halaman yang pindah ke `(site)` (redesign) wajib punya spec sendiri dengan pola yang sama, termasuk axe di dua tema. Helper axe dan tema ada di `e2e/support/a11y.ts`. Teks diambil dari kamus (`import { id } from "../src/contexts/language/translations/id"`), bukan ditulis ulang di test.

Rencana berikutnya (ROADMAP fase 5): generate sertifikat di stack lokal / project Supabase uji, dan menjalankan E2E di CI terhadap project uji.

## 3. Database (pgTAP)

- Letak: `supabase/tests/database/NN_<topik>.test.sql`. Jalankan dengan `pnpm db:start` (sekali) lalu `pnpm db:test`.
- Setiap file: `begin; … select plan(n); … select * from finish(); rollback;`. Data uji dibuat di dalam transaksi, jadi tidak tersisa.
- Meniru user: `select set_config('request.jwt.claims', '{"sub":"<uuid>","role":"authenticated"}', true); set local role authenticated;`. Meniru pengunjung: `set local role anon;`.
- Pola serangan: `throws_ok($$<sql>$$, '42501', null, '<deskripsi>')` untuk yang harus ditolak, `lives_ok` untuk yang boleh.
- Setiap migrasi yang menyentuh RLS, grant, fungsi, atau storage wajib menambah test di sini (skill `/db-migration`).

E2E terhadap stack lokal (tanpa menyentuh database server): build dengan env lokal, lalu pakai sertifikat dari seed:

```bash
pnpm db:start
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=<publishable> \
SUPABASE_SERVICE_ROLE_KEY=<secret> pnpm build    # key dari pnpm db:status
pnpm exec next start -p 3123 &
E2E_BASE_URL=http://localhost:3123 E2E_CERT_NO="DEV/0001/2026" pnpm test:e2e
```

Build ulang dengan env normal sesudahnya, karena URL Supabase ikut tertanam di bundle client.

## 4. Uji manual yang tetap wajib

Untuk perubahan UI atau alur yang belum tercakup test:

- light + dark mode, layar 375 px / 768 px / 1440 px (screenshot, lalu periksa dengan mata), keyboard Tab di semua tombol;
- ganti bahasa id/en;
- route API: tanpa token → 401, user tenant lain → 403, user sah → 2xx ([SECURITY.md §4](SECURITY.md#4-cara-menguji));
- halaman verifikasi: tombol unduh PDF/PNG, bagikan, dan salin tautan.

## 5. Definisi "terverifikasi" sebelum minta review

```bash
pnpm check      # typecheck + lint + unit test
pnpm build      # cek output: rute yang berubah punya simbol ○/ƒ yang diharapkan
pnpm test:e2e   # bila menyentuh halaman publik
pnpm db:reset && pnpm db:test && pnpm db:lint   # bila menyentuh supabase/
```

Langkah lengkap dan cara membaca hasilnya ada di skill `/verify`.
