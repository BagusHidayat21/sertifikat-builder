---
paths:
  - "src/**/*.tsx"
  - "src/hooks/**/*.ts"
  - "src/features/**/hooks/**/*.ts"
---

# Aturan Komponen React & Hook

> Komponen untuk halaman baru (`(site)`) juga tunduk pada `.claude/rules/site-design.md` dan `docs/DESIGN_SYSTEM.md`. Bila bertentangan dengan pola di kode lama, aturan baru yang berlaku.

## Penempatan

- Komponen milik satu fitur → `src/features/<fitur>/components/`. Komponen generik dipakai ≥2 fitur → `src/components/shared/`. Kerangka situs baru (header, footer, tombol) → `src/components/site/`. Kerangka lama (header, sidebar dashboard) → `src/components/layout/`, dibekukan. Primitive shadcn → `src/components/ui/` (tambah lewat `pnpm dlx shadcn@latest add`, tanpa logika bisnis). ESLint melarang `ui/` dan `shared/` mengimpor `features/`.
- `src/app/**/page.tsx` hanya merakit. Halaman baru: Server Component yang mengambil data lewat `features/<x>/server.ts` lalu merender `<XxxView>` client (lihat `.claude/rules/app-router.md`). Halaman client lama: panggil hook halaman (`use<Nama>Page`) lalu render komponen. Target < 150 baris.
- Hook halaman yang menerima data dari server (`useCekPage(certificate)`) hanya mengurus interaksi browser, bukan mengambil data lagi.
- Logika state/efek/fetch → custom hook di `features/<fitur>/hooks/`. Komponen fokus ke tampilan.
- Batas ukuran: komponen > 300 baris atau hook > 250 baris → pecah.

## Penamaan

- File komponen dan context: `PascalCase.tsx` (di `features/`, `components/layout|shared`, `contexts/`). Hanya primitive `components/ui/` yang kebab-case (konvensi shadcn). Jangan campur gaya dalam satu folder.
- Hook: `useCamelCase.ts`, selalu diawali `use`.
- Props: `interface <Komponen>Props`. Hanya terima field yang dipakai (jangan oper seluruh row DB).

## Pola wajib

- `"use client"` hanya di file yang memang butuh state/efek/event browser. Komponen tanpa state/efek/event dibiarkan tanpa direktif, sehingga bisa dipakai di server maupun client.
- Kode client **tidak** boleh mengimpor `@/lib/supabase/server`, `@/features/*/server`, atau `@/lib/auth/server-auth` (ESLint + `server-only` menolaknya).
- Teks UI: di Server Component `const t = await getT()`, di client `const { t } = useLanguage()`, lalu `t("section.key")`. Key baru ditambahkan ke `translations/id.ts` **dan** `en.ts`.
- Notifikasi: `toast` dari `sonner`. Jangan pakai `alert()`.
- Panggilan ke `/api/*` yang butuh login: `authFetch` dari `@/lib/api/auth-fetch`.
- Gambar: `next/image` dengan `width/height` atau `fill` + `sizes`. Jangan `<img>` untuk gambar besar.
- Efek: setiap `useEffect` yang memasang listener/timer wajib mengembalikan cleanup. Request async di efek wajib dibatalkan (`AbortController` atau flag `cancelled`).
- Pencarian & filter: input pencarian/filter harus berjalan **otomatis tanpa wajib tekan Enter** (tetap dukung Enter/submit langsung bila ditekan), tetapi **wajib memakai debounce** (`300–400 ms` untuk pencarian ke server/URL seperti `ListSearchForm` & `SearchHeroForm`, `150–200 ms` untuk filter client lewat `useDebounce` dari `@/hooks/useDebounce`) agar tidak menembak server per karakter. Hindari request ulang bila query tidak berubah, terapkan `minLength` untuk pencarian publik, dan jalankan filter dropdown (`<select>`) langsung saat nilai berubah.
- Jangan set `document.title`. Pakai `export const metadata` / `generateMetadata` di layout/page server.
- Jangan manipulasi `document.body.style` secara global dari halaman. Gunakan class/layout.

## Larangan

- `dangerouslySetInnerHTML` dengan data dari user/DB.
- Menyimpan role/izin di `localStorage` sebagai dasar keputusan akses. UI boleh menyembunyikan tombol, tetapi server yang memutuskan.
- `console.log` di komponen (kecuali sementara saat debug, lalu dihapus sebelum commit).
- Import dari file internal fitur lain (`@/features/x/hooks/...`). Pakai `@/features/x`.
