---
paths:
  - "src/app/**/page.tsx"
  - "src/app/**/layout.tsx"
  - "src/app/**/not-found.tsx"
  - "src/app/**/error.tsx"
  - "src/app/**/loading.tsx"
  - "src/app/*.ts"
  - "src/app/*.tsx"
  - "src/proxy.ts"
---

# Aturan App Router (`src/app/**`)

Next.js 16 berbeda dari data latih. Sebelum memakai API Next, baca bagiannya di `node_modules/next/dist/docs/`. Pedoman proyek: `docs/NEXTJS_BEST_PRACTICES.md`.

## Dua root layout

- `(site)/` = desain baru (root layout + `site.css`). **Halaman baru selalu di sini**, aturan tampilan: `.claude/rules/site-design.md`.
- `(legacy)/` = halaman lama, dibekukan sampai dipindah ke `(site)` (ADR 0006). Jangan menambah halaman baru di sana.
- `app/global-not-found.tsx` menangani URL yang tidak ada; `notFound()` di dalam grup memakai `not-found.tsx` grup itu.

## page.tsx & layout.tsx

- **Server Component secara default.** Jangan menaruh `"use client"` di `page.tsx` atau `layout.tsx` baru. Bagian interaktif → komponen `XxxView` (`"use client"`) di `features/<fitur>/components/`.
- Halaman tipis (< 60 baris): `await params` → panggil DAL `@/features/<x>/server` → `notFound()` bila kosong → render view.
- Ketik props dengan helper global: `PageProps<"/cek/[...certificate_no]">`, `LayoutProps<"/...">`. `params` dan `searchParams` adalah **Promise**.
- Props ke client component harus serializable dan seminimal mungkin.
- Halaman client lama yang disentuh boleh tetap client, tetapi jangan menambah fetch `useEffect` baru di sana. Kalau mengubah alur datanya, konversi (skill `/server-page`).

## Metadata

- Setiap halaman publik mengekspor `metadata` atau `generateMetadata`. **Dilarang** `document.title`.
- `generateMetadata` memakai fungsi DAL yang sama dengan halaman (sudah di-`cache()`, jadi query tidak dobel).
- Data orang (sertifikat, peserta) → `robots: { index: false, follow: false }`. Jangan menambah path itu ke Disallow `robots.ts`.
- Judul cukup bagian khususnya; template judul ada di root layout masing-masing (`%s | Certify` di `(site)`). Teks metadata di `(site)` lewat `getT()`.

## Status & navigasi

- Tidak ditemukan → `notFound()` (dari `next/navigation`). Redirect server → `redirect()`.
- Jangan menambah `loading.tsx` di rute yang harus mengembalikan 404 asli (streaming memulai respons dengan 200).
- `error.tsx` wajib `"use client"`, menerima `{ error: unknown; retry: () => void }`, dan memanggil `retry()` (bukan `reset()`). Di `(site)` memakai `StatusMessage`, di `(legacy)` `StatusScreen`.
- `typedRoutes` aktif: `href` harus rute yang ada. String dinamis yang sudah divalidasi → `as Route` + komentar.

## proxy.ts

- Hanya untuk redirect/rewrite murah (dan, setelah fase 3, refresh session). **Bukan** lapisan otorisasi.
- Selalu berjalan di Node.js; jangan mengekspor `runtime`.
