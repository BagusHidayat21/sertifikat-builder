# Architecture Decision Records (ADR)

Catatan singkat keputusan arsitektur: apa yang diputuskan, mengapa, dan konsekuensinya. Tujuannya agar anggota tim baru (dan agen AI) tidak mengulang perdebatan lama atau tanpa sadar membatalkan keputusan.

- Satu keputusan = satu file `NNNN-judul-kebab-case.md`, salin dari [0000-template.md](0000-template.md).
- ADR tidak diedit setelah diterima. Kalau keputusan berubah, tulis ADR baru dengan status `Menggantikan NNNN` dan ubah status ADR lama menjadi `Digantikan oleh NNNN`.
- Tulis ADR bila: memilih library/pola baru, mengubah batas keamanan, mengubah struktur folder, atau menunda sesuatu dengan sengaja.

| No                                                  | Judul                                          | Status               |
| --------------------------------------------------- | ---------------------------------------------- | -------------------- |
| [0001](0001-server-first-public-pages.md)           | Halaman publik server-first                    | Diterima             |
| [0002](0002-feature-dal-server-ts.md)               | Data Access Layer per fitur di `server.ts`     | Diterima             |
| [0003](0003-vitest-playwright.md)                   | Vitest untuk unit, Playwright untuk E2E        | Diterima             |
| [0004](0004-session-localstorage-until-phase-3.md)  | Session tetap di localStorage sampai fase 3    | Digantikan oleh 0007 |
| [0005](0005-official-nextjs-skills-not-vendored.md) | Skill resmi Next.js tidak di-vendor ke repo    | Diterima             |
| [0006](0006-two-root-layouts-for-redesign.md)       | Dua root layout untuk membangun ulang frontend | Selesai / dipensiunkan (satu root layout `(site)`) |
| [0007](0007-session-in-cookies.md)                  | Session di cookie (`@supabase/ssr`)            | Diterima             |
