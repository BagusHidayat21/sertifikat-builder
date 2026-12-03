---
paths:
  - "src/lib/supabase/server.ts"
  - "src/features/**/server.ts"
  - "src/features/**/selects.ts"
---

# Aturan Data Access Layer server

- Baris pertama: `import "server-only";`.
- Client: `createPublicServerClient()` dari `@/lib/supabase/server` (anon key, tanpa session, tunduk RLS). **Jangan** memakai `getSupabaseAdmin()` / service role di sini; itu hanya untuk `src/app/api/**`.
- Bungkus setiap fungsi baca yang diekspor dengan `cache()` dari `react`, supaya `generateMetadata` + `page` berbagi satu query per request.
- Kolom select publik diambil dari modul murni (`features/certificates/selects.ts`), bukan dari `queries.ts` (yang menarik client browser `"use client"`). Jangan `select('*')` pada `members`.
- Kembalikan `null` untuk "tidak ditemukan"; lempar `Error` (pesan umum + konteks) untuk kegagalan DB. Halaman yang memanggil memutuskan `notFound()`.
- `server.ts` **tidak** diekspor dari `index.ts` fitur. Yang mengimpornya: `src/app/**` (page, layout, route, generateMetadata) dan modul server lain.
- Validasi parameter URL sebelum dipakai di query (pola, panjang). Contoh: pembeda UUID vs XID di `getPublicCertificateByShortId`.
- Setelah fase 3 (session cookie), fungsi yang membaca data milik user memakai client ber-session dan memeriksa keanggotaan tenant di sini.
