---
paths:
  - "src/app/(site)/**"
  - "src/app/global-not-found.tsx"
  - "src/components/site/**"
  - "src/components/app/**"
  - "src/features/marketing/**"
---

# Aturan Desain Situs

Sumber lengkap: `docs/DESIGN_SYSTEM.md`. Aturan ini berlaku untuk seluruh antarmuka di `(site)` (`(main)`, `(auth)`, dan `(app)`), serta mengalahkan pola lama mana pun di codebase.

## Wajib

- Server Component default. `"use client"` hanya untuk island kecil yang butuh state/event (`ThemeToggle`, `SpecimenShowcase`). Island menerima teks yang sudah diterjemahkan sebagai props bila bisa.
- Warna hanya token: `paper`, `surface`, `ink`, `ink-soft`, `line`, `brand`, `brand-strong` + `brand-on`, `verified`. Mode gelap otomatis lewat token, jadi tidak menulis `dark:` untuk warna. `dark:` hanya untuk menukar ikon.
- Tombol dan link berbentuk tombol: `buttonStyles({ variant, size })` dari `@/components/site/button-styles`.
- Font: Plus Jakarta Sans (`font-sans`) untuk semua teks antarmuka, judul juga. Serif `font-certificate` hanya untuk gambar kertas sertifikat.
- Lebar konten `<Container>`; section `py-14 lg:py-20` dengan `aria-labelledby` (skala jarak lengkap di `docs/DESIGN_SYSTEM.md` §4: rapat tapi tetap bernapas, tanpa pita kosong besar); judul section lewat `SectionHeading` (`src/features/marketing/components/landing/SectionHeading.tsx`).
- Teks lewat `getT()` / `useLanguage().t`, key literal, di `id.ts` dan `en.ts` (lihat `.claude/rules/i18n.md`). Data berulang di `content.ts`.
- Aksesibilitas: satu `h1`, fokus terlihat, `aria-label` di tombol ikon, ikon dekoratif `aria-hidden`, `prefers-reduced-motion`.
- Gerak (detail di `docs/DESIGN_SYSTEM.md` §6): dialog/sheet Radix pakai keyframe `animate-in`/`animate-out`, bukan `transition`. Buka 200–300 ms _ease-out_, tutup lebih cepat. Geser posisi hanya di `motion-safe:`. Konten yang bergerak sendiri wajib punya tombol jeda.
- Halaman baru: test E2E + axe seperti `e2e/landing.spec.ts`. Cek tampilan di 375 px dan mode gelap sebelum commit.

## Dilarang

- CSS global baru, `!important`, selector atribut (`[class*=…]`), aturan untuk tag. `src/app/(site)/site.css` hanya berisi token dan dasar.
- Warna mentah (`bg-gray-*`, `text-blue-*`, hex di className) kecuali bayangan yang memakai warna tinta.
- Kelas utilitas dekoratif lama yang tidak berbasis token (`gradient-primary`, `card-hover`, dll.).
- Library animasi JS tambahan untuk dekorasi atau fade-in per section; gunakan CSS motion.
- Label HURUF KAPITAL di atas judul, satu kata berwarna di judul, deretan kartu identik ber-bayangan, `→` di teks tombol.
- Angka, logo pelanggan, atau testimoni karangan. Klaim fitur yang tidak ada di kode.
- Mengimpor shell atau context UI lama yang dilarang `eslint.config.mjs`.
