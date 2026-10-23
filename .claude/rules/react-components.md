---
paths:
  - "src/**/*.tsx"
  - "src/hooks/**/*.ts"
  - "src/features/**/hooks/**/*.ts"
---

# Aturan Komponen React & Hook

## Penempatan

- Komponen milik satu fitur → `src/features/<fitur>/components/`. Komponen generik dipakai ≥2 fitur → `src/components/shared/`. Kerangka aplikasi (header, sidebar) → `src/components/layout/`. Primitive shadcn → `src/components/ui/` (tambah lewat `npx shadcn@latest add`, tanpa logika bisnis). ESLint melarang `ui/` dan `shared/` mengimpor `features/`.
- `src/app/**/page.tsx` hanya merakit: panggil hook halaman (`use<Nama>Page`) lalu render komponen. Target < 150 baris.
- Logika state/efek/fetch → custom hook di `features/<fitur>/hooks/`. Komponen fokus ke tampilan.
- Batas ukuran: komponen > 300 baris atau hook > 250 baris → pecah.

## Penamaan

- File komponen dan context: `PascalCase.tsx` (di `features/`, `components/layout|shared`, `contexts/`). Hanya primitive `components/ui/` yang kebab-case (konvensi shadcn). Jangan campur gaya dalam satu folder.
- Hook: `useCamelCase.ts`, selalu diawali `use`.
- Props: `interface <Komponen>Props`. Hanya terima field yang dipakai (jangan oper seluruh row DB).

## Pola wajib

- `"use client"` hanya di file yang memang butuh state/efek/event browser.
- Teks UI: `const { t } = useLanguage()` lalu `t("section.key")`. Key baru ditambahkan ke `translations/id.ts` **dan** `en.ts`.
- Notifikasi: `toast` dari `sonner`. Jangan pakai `alert()`.
- Panggilan ke `/api/*` yang butuh login: `authFetch` dari `@/lib/api/auth-fetch`.
- Gambar: `next/image` dengan `width/height` atau `fill` + `sizes`. Jangan `<img>` untuk gambar besar.
- Efek: setiap `useEffect` yang memasang listener/timer wajib mengembalikan cleanup. Request async di efek wajib dibatalkan (`AbortController` atau flag `cancelled`).
- Jangan set `document.title` berulang dengan `setTimeout`. Pakai `export const metadata` / `generateMetadata` di layout/page server, atau satu kali di efek.
- Jangan manipulasi `document.body.style` secara global dari halaman. Gunakan class/layout.

## Larangan

- `dangerouslySetInnerHTML` dengan data dari user/DB.
- Menyimpan role/izin di `localStorage` sebagai dasar keputusan akses. UI boleh menyembunyikan tombol, tetapi server yang memutuskan.
- `console.log` di komponen (kecuali sementara saat debug, lalu dihapus sebelum commit).
- Import dari file internal fitur lain (`@/features/x/hooks/...`). Pakai `@/features/x`.
