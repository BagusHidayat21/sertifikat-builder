# 0003. Vitest untuk unit, Playwright untuk E2E

- **Status:** Diterima
- **Tanggal:** 2026-12-02
- **Terkait:** [TESTING.md](../TESTING.md)

## Konteks

Proyek belum punya test otomatis sama sekali; verifikasi hanya typecheck, lint, build, dan uji manual. Refactor ke Server Component dan rencana migrasi auth butuh jaring pengaman.

## Keputusan

- **Vitest** untuk unit test fungsi murni, ditaruh di samping file (`*.test.ts`), environment `node`. Path alias memakai `resolve.tsconfigPaths` bawaan Vite 8, tanpa plugin.
- **Playwright** (Chromium) untuk smoke test halaman publik terhadap build production (`next start`), di folder `e2e/`.
- CI menjalankan Vitest di setiap branch/MR. E2E belum masuk CI karena butuh browser dan database uji (ROADMAP 5.8).

## Alternatif yang dipertimbangkan

- **Jest** — butuh transform tambahan untuk ESM/TS; Vitest lebih cepat dan konfigurasinya sejalan dengan tooling modern.
- **Testing Library untuk komponen** — ditunda. Nilai terbesar saat ini ada di fungsi murni (keamanan, parser, nomor) dan perilaku HTTP halaman, bukan di detail render komponen.

## Konsekuensi

- Developer perlu `npx playwright install chromium` sekali per mesin untuk E2E.
- Test E2E yang membutuhkan data nyata memakai env `E2E_CERT_NO` dan otomatis di-_skip_ bila tidak di-set.
