---
paths:
  - "src/**/*.test.ts"
  - "e2e/**/*.ts"
  - "vitest.config.mts"
  - "playwright.config.ts"
---

# Aturan Test

Panduan lengkap: `docs/TESTING.md`.

## Unit (Vitest)

- File di samping kode: `nama.test.ts`. Import eksplisit dari `vitest` (tanpa globals).
- Hanya fungsi murni (`lib/`, `service.ts`, parser, formatter, validator). Jangan memanggil Supabase, jaringan, atau filesystem nyata. Pisahkan logika murni dari I/O bila perlu.
- Kode keamanan diuji dengan input serangan: `../`, path absolut, CRLF, `<script>`, tipe non-string.
- Waktu: `vi.useFakeTimers()` + `vi.setSystemTime(...)`, dikembalikan dengan `vi.useRealTimers()` di `afterEach`.
- Nama test menjelaskan perilaku ("returns null for garbage"), bukan implementasi.
- Bug fix: tulis test yang gagal dulu, baru perbaiki kodenya.

## E2E (Playwright)

- Test di `e2e/*.spec.ts`, berjalan terhadap build production (`next start`), bukan `next dev`.
- Hanya **membaca**. Jangan membuat test yang menulis ke database kecuali terhadap project Supabase uji dan di-guard env.
- Data nyata lewat env (`E2E_CERT_NO`) + `test.skip(!value, "alasan")`. Jangan meng-hardcode nomor sertifikat atau nama orang.
- Utamakan locator berbasis peran/teks (`getByRole`, `getByText`) dan assert status HTTP untuk perilaku server (404, redirect).
- Jangan `waitForTimeout`; tunggu kondisi (`toBeVisible`, `toHaveTitle`).
