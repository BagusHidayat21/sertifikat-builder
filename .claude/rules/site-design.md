---
paths:
  - "src/app/(site)/**"
  - "src/app/global-not-found.tsx"
  - "src/components/site/**"
  - "src/components/app/**"
  - "src/features/marketing/**"
---

# Aturan Desain Situs

Sumber lengkap: `docs/DESIGN_SYSTEM.md` (panduan brand v3, token warna, tipografi, bahasa visual Hero, dan guardrail). Fokus pada konsistensi brand, token, dan aksesibilitas — susunan layout & section tetap fleksibel saat refactor.

## Wajib

- Server Component default. `"use client"` hanya untuk island kecil yang butuh state/event (`ThemeToggle`, `HeroKineticCanvas`, dll.). Island menerima teks yang sudah diterjemahkan sebagai props bila bisa.
- Warna hanya token: `paper`, `surface`, `ink`, `ink-soft`, `line`, `brand`, `brand-strong` + `brand-on`, `verified`, `warning`, `danger`. Mode gelap otomatis lewat token, jadi tidak menulis `dark:` untuk warna (`dark:` hanya untuk menukar ikon / SVG inline di `Logo.tsx`).
- Tombol dan link berbentuk tombol: `buttonStyles({ variant, size })` dari `@/components/site/button-styles` (boleh ditambah modifier seperti `rounded-full` untuk Hero CTA).
- Font: Plus Jakarta Sans (`font-sans`) untuk semua teks antarmuka, judul juga. Serif `font-certificate` hanya untuk gambar kertas sertifikat.
- Lebar konten publik memakai `<Container>` (`max-w-[1360px]`), section memakai `<section aria-labelledby="...">`.
- Teks lewat `getT()` / `useLanguage().t`, key literal, di `id.ts` dan `en.ts` (lihat `.claude/rules/i18n.md`). Data berulang di `content.ts`.
- Aksesibilitas: satu `h1`, fokus terlihat, `aria-label` di tombol ikon, ikon dekoratif `aria-hidden`, `prefers-reduced-motion`.
- Gerak: dialog/sheet Radix pakai keyframe `animate-in`/`animate-out`, bukan `transition`. Hormati `prefers-reduced-motion` pada seluruh animasi/kanvas/parallax.
- Halaman baru: test E2E + axe seperti `e2e/landing.spec.ts`. Cek tampilan di 1440, 820, dan 375 px (terang + gelap) sebelum commit.

## Dilarang

- CSS global baru, `!important`, selector atribut (`[class*=…]`), aturan untuk tag. `src/app/(site)/site.css` hanya berisi token dan dasar.
- Warna mentah (`bg-gray-*`, `text-blue-*`, hex di className) kecuali bayangan yang memakai warna tinta.
- Kelas utilitas dekoratif lama yang tidak berbasis token (`gradient-primary`, `card-hover`, dll.).
- Library animasi JS tambahan untuk dekorasi atau fade-in per section; gunakan CSS motion.
- Label HURUF KAPITAL di atas judul, satu kata berwarna di judul, deretan kartu identik ber-bayangan, `→` di teks tombol.
- Angka, logo pelanggan, atau testimoni karangan. Klaim fitur yang tidak ada di kode.
- Mengimpor shell atau context UI lama yang dilarang `eslint.config.mjs`.
