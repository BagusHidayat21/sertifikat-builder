---
paths:
  - "src/lib/supabase/server.ts"
  - "src/features/**/server.ts"
  - "src/features/**/server-queries.ts"
  - "src/features/**/actions.ts"
  - "src/features/**/actions/*.ts"
  - "src/features/**/selects.ts"
---

# Aturan Data Access Layer & Server Actions

Batas impor antar modul server vs client ditegakkan di `eslint.config.mjs` (Single Source of Truth) dan `import "server-only"`.

- **Baris pertama** modul DAL (`server.ts`, `server-queries.ts`): `import "server-only";`. File Server Actions memakai `"use server";`.
- **Dua client server di `@/lib/supabase/server`** (ADR 0007 sudah aktif):
  - `createPublicServerClient()` — anon key tanpa session, berjalan sebagai `anon`, tunduk RLS. Untuk data publik (`/verify`, `/search`, dll.).
  - `createSessionServerClient()` — membaca session cookie, berjalan sebagai `authenticated`, tunduk RLS milik user tersebut. Di Server Component cookie bersifat read-only (`src/proxy.ts` sudah me-refresh session sebelum halaman dirender); di Server Action & Route Handler cookie hasil refresh ditulis normal.
  - **Jangan** memakai `getSupabaseAdmin()` / service role di sini; itu khusus `src/app/api/**` dan `scripts/**` (`eslint.config.mjs` menolaknya).
- Bungkus setiap fungsi baca yang diekspor dengan `cache()` dari `react`, supaya `generateMetadata` + `page` berbagi satu query per request.
- Kolom select diambil dari modul murni (`features/<x>/selects.ts`), bukan dari `queries.ts` (yang menarik client browser `supabaseClient`). Jangan `select('*')` pada `members`.
- Kembalikan `null` untuk "tidak ditemukan"; lempar `Error` (pesan umum + konteks) untuk kegagalan DB. Halaman yang memanggil memutuskan `notFound()`.
- `server.ts`, `server-queries.ts`, dan `actions.ts`/`actions/*.ts` **tidak** diekspor dari `index.ts` fitur. Impor dari `src/app/**` atau modul server lain.
- Validasi parameter URL sebelum dipakai di query (pola, panjang). Contoh: pembeda UUID vs XID di `getPublicCertificateByShortId`.
- **Performa & Anti N+1**: jalankan query independen secara paralel (`Promise.all`), pilih kolom eksplisit, dan hindari loop query/N+1 — aturan lengkap & tabel pola chunking ada di `.claude/skills/supabase-perf/SKILL.md` (`/supabase-perf`).
