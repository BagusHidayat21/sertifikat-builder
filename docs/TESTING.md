# Testing

Tiga lapis pengujian, dari yang paling murah:

| Lapis | Alat | Menguji | Jalan di CI |
|---|---|---|---|
| Unit | Vitest (`npm test`) | Fungsi murni: `lib/`, `features/*/service.ts`, parser, formatter, keamanan path/HTML | Ya, setiap branch/MR |
| E2E smoke | Playwright (`npm run test:e2e`) | Halaman publik lewat build production: status HTTP, judul, 404, SSR sertifikat, robots/sitemap | Belum (butuh browser + DB) |
| Keamanan DB | `npm run test:rls` | RLS, trigger, dan policy storage lewat REST dengan token sungguhan | Tidak (manual, lihat [DATABASE.md §6](DATABASE.md#6-menguji-rls)) |

Ditambah pemeriksaan statis: `npm run typecheck` dan `npm run lint`. Gabungan cepat: `npm run check`.

---

## 1. Unit test (Vitest)

- Config: [vitest.config.mts](../vitest.config.mts) (environment `node`, alias `@/` dari tsconfig).
- Letak: di samping file yang diuji, `nama.test.ts`. Contoh: `src/lib/security/safe-path.test.ts`.
- Import eksplisit: `import { describe, expect, it } from "vitest";` (tanpa globals).
- Perintah:
  ```bash
  npm test               # sekali jalan (dipakai CI)
  npm run test:watch     # mode watch saat mengembangkan
  npm run test:coverage  # laporan coverage lib/ + service.ts di coverage/
  ```

**Wajib ditulis** saat:
- menambah atau mengubah fungsi murni di `src/lib/**` atau `features/*/service.ts`;
- memperbaiki bug di fungsi murni. Tulis test yang gagal dulu, lalu perbaiki. Contoh: `parseXID` membaca 11 karakter, padahal timestamp base36 hanya 8;
- menyentuh kode keamanan (`safe-path`, `html`, validasi zod). Sertakan kasus serangan (`../`, CRLF, `<script>`).

**Tidak** diuji di Vitest: komponen React, hook yang memanggil Supabase, dan route handler yang memanggil DB. Itu bagian E2E, atau dipisah dulu menjadi fungsi murni yang bisa diuji.

Fake timer untuk kode berbasis waktu: `vi.useFakeTimers(); vi.setSystemTime(new Date("2026-01-01"))`, lalu `vi.useRealTimers()` di `afterEach`.

## 2. E2E smoke (Playwright)

- Config: [playwright.config.ts](../playwright.config.ts). Test: `e2e/*.spec.ts`. Browser: Chromium.
- Pasang browser sekali per mesin: `npx playwright install chromium`.

Cara menjalankan:

```bash
# A. Otomatis: build + start di port 3100 (butuh .env.local berisi Supabase)
npm run test:e2e

# B. Ke server yang sudah jalan (lebih cepat saat iterasi)
npm run build && npx next start -p 3123 &
E2E_BASE_URL=http://localhost:3123 npm run test:e2e

# C. Termasuk sertifikat sungguhan (SSR + noindex)
E2E_BASE_URL=http://localhost:3123 E2E_CERT_NO="NOMOR/SERTIFIKAT/YANG/ADA" npm run test:e2e
```

- `E2E_CERT_NO` harus nomor sertifikat yang ada di database tujuan. Tanpa variabel ini, test itu di-*skip*.
- Jangan menjalankan E2E yang **menulis** data ke database production. Smoke test saat ini hanya membaca.
- Laporan gagal: `playwright-report/` dan `test-results/` (di-gitignore). Trace aktif saat retry pertama.

Yang sudah dicakup:
- `/`, `/faq`, `/about`, `/categories`: status 200 dan `<title>` benar.
- URL tak dikenal → 404 dengan `StatusScreen`.
- `robots.txt`, `sitemap.xml`.
- `/cek/<tidak-ada>` → 404 + `noindex`. `/c/redirect/<tidak-ada>` → 404.
- `/cek/<ada>` → 200, nomor sertifikat ada di HTML sebelum JavaScript jalan (bukti SSR), `noindex`.

Rencana berikutnya (ROADMAP fase 5): alur login dengan akun uji, generate sertifikat di project Supabase uji, dan menjalankan E2E di CI terhadap project uji.

## 3. Uji manual yang tetap wajib

Untuk perubahan UI atau alur yang belum tercakup test:
- light + dark mode, layar mobile;
- ganti bahasa id/en;
- route API: tanpa token → 401, user tenant lain → 403, user sah → 2xx ([SECURITY.md §4](SECURITY.md#4-cara-menguji));
- halaman verifikasi: tombol unduh PDF/PNG, bagikan, dan salin tautan.

## 4. Definisi "terverifikasi" sebelum minta review

```bash
npm run check      # typecheck + lint + unit test
npm run build      # cek output: rute yang berubah punya simbol ○/ƒ yang diharapkan
npm run test:e2e   # bila menyentuh halaman publik
```

Langkah lengkap dan cara membaca hasilnya ada di skill `/verify`.
