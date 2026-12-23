---
paths:
  - "src/**/*.tsx"
  - "src/hooks/**/*.ts"
  - "src/features/**/hooks/**/*.ts"
---

# Aturan Komponen React & Hook

> Komponen untuk halaman di `src/app/(site)/**` juga tunduk pada `.claude/rules/site-design.md` dan `docs/DESIGN_SYSTEM.md`. Batas impor ditegakkan di `eslint.config.mjs` (Single Source of Truth).

## Penempatan

- Komponen milik satu fitur → `src/features/<fitur>/components/`.
- Komponen generik dipakai ≥2 fitur → `src/components/shared/`.
- Kerangka situs publik (header, footer, error view, tombol) → `src/components/site/`.
- Kerangka aplikasi terautentikasi (shell, sidebar, header, dialog, filter, paginasi) → `src/components/app/`.
- Primitive shadcn → `src/components/ui/` (tambah lewat `pnpm dlx shadcn@latest add`, tanpa logika bisnis).
- `src/app/**/page.tsx` hanya merakit — ikuti aturan tipis Server Component di `.claude/rules/app-router.md`.
- Logika state/efek/fetch → custom hook di `features/<fitur>/hooks/`. Hook yang menerima data dari server hanya mengurus interaksi browser, bukan mengambil data ulang.
- Batas ukuran: komponen > 300 baris atau hook > 250 baris → pecah.

## Penamaan

- File komponen dan context: `PascalCase.tsx`.
- Helper style/config/navigasi non-komponen di `components/site/` dan `components/app/` memakai `kebab-case.ts` (mis. `button-styles.ts`, `input-styles.ts`, `fonts.ts`, `nav.ts`, `theme.ts`).
- Primitive `components/ui/` memakai `kebab-case.tsx` (konvensi shadcn).
- Hook: `useCamelCase.ts`, selalu diawali `use`.
- Props: `interface <Komponen>Props`. Hanya terima field yang dipakai (jangan oper seluruh row DB).

## Pola wajib

- `"use client"` hanya di file yang memang butuh state/efek/event browser. Komponen tanpa state/efek/event dibiarkan tanpa direktif, sehingga bisa dipakai di server maupun client.
- Batas impor antar layer (`ui/`, `shared/`, `lib/`, `site/`, `app/`, modul `server-only`, dan `server-auth.ts`) mengikuti `eslint.config.mjs`.
- Teks UI & metadata: lihat `.claude/rules/i18n.md` dan `.claude/rules/app-router.md`.
- Notifikasi: `toast` dari `sonner`. Jangan pakai `alert()`.
- Panggilan ke `/api/*` yang butuh login: `authFetch` dari `@/lib/api/auth-fetch`.
- Gambar: `next/image` dengan `width/height` atau `fill` + `sizes`. Jangan `<img>` untuk gambar besar.
- Efek: setiap `useEffect` yang memasang listener/timer wajib mengembalikan cleanup. Request async di efek wajib dibatalkan (`AbortController` atau flag `cancelled`).
- Pencarian & filter: input pencarian/filter berjalan **otomatis tanpa wajib tekan Enter** (tetap dukung Enter/submit langsung bila ditekan), dengan **debounce** (`300–400 ms` untuk pencarian server/URL seperti `ListSearchForm` & `SearchHeroForm`, `150–200 ms` untuk filter client lewat `useDebounce` dari `@/hooks/useDebounce`). Hindari request ulang bila query tidak berubah, terapkan `minLength` untuk pencarian publik, dan jalankan filter dropdown (`<select>`) langsung saat nilai berubah.
- Jangan manipulasi `document.body.style` secara global dari halaman. Gunakan class/layout.

## Larangan

- `dangerouslySetInnerHTML` dengan data dari user/DB.
- Menyimpan role/izin di `localStorage` sebagai dasar keputusan akses. UI boleh menyembunyikan tombol, tetapi server yang memutuskan.
- `console.log` di komponen (kecuali sementara saat debug, lalu dihapus sebelum commit).
- Import dari file internal fitur lain (`@/features/x/hooks/...`). Pakai `@/features/x`.
