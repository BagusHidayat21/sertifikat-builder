---
paths:
  - "src/app/(site)/**"
  - "src/app/global-not-found.tsx"
  - "src/components/site/**"
  - "src/features/marketing/**"
---

# Aturan Desain Situs Baru

Sumber lengkap: `docs/DESIGN_SYSTEM.md`. Aturan ini mengalahkan pola apa pun di `(legacy)` atau branch lama.

## Wajib

- Server Component default. `"use client"` hanya untuk island kecil yang butuh state/event (`ThemeToggle`, `SpecimenShowcase`). Island menerima teks yang sudah diterjemahkan sebagai props bila bisa.
- Warna hanya token: `paper`, `surface`, `ink`, `ink-soft`, `line`, `brand`, `brand-strong` + `brand-on`, `verified`. Mode gelap otomatis lewat token, jadi tidak menulis `dark:` untuk warna. `dark:` hanya untuk menukar ikon.
- Tombol dan link berbentuk tombol: `buttonStyles({ variant, size })` dari `@/components/site/button-styles`.
- Font: Plus Jakarta Sans (`font-sans`) untuk semua teks antarmuka, judul juga. Serif `font-certificate` hanya untuk gambar kertas sertifikat.
- Lebar konten `<Container>`; section `py-14 lg:py-20` dengan `aria-labelledby` (skala jarak lengkap di DESIGN_SYSTEM §4: rapat tapi tetap bernapas, tanpa pita kosong besar); judul section lewat `SectionHeading`.
- Teks lewat `getT()` / `useLanguage().t`, key literal, di `id.ts` dan `en.ts`. Data berulang di `content.ts`.
- Aksesibilitas: satu `h1`, fokus terlihat, `aria-label` di tombol ikon, ikon dekoratif `aria-hidden`, `prefers-reduced-motion`.
- Gerak (detail di DESIGN_SYSTEM §6): dialog/sheet Radix pakai keyframe `animate-in`/`animate-out`, bukan `transition`. Buka 200–300 ms _ease-out_, tutup lebih cepat. Geser posisi hanya di `motion-safe:`. Konten yang bergerak sendiri wajib punya tombol jeda.
- Halaman baru: test E2E + axe seperti `e2e/landing.spec.ts`. Cek tampilan di 375 px dan mode gelap sebelum commit.

## Dilarang

- CSS global baru, `!important`, selector atribut (`[class*=…]`), aturan untuk tag. `site.css` hanya berisi token dan dasar.
- Warna mentah (`bg-gray-*`, `text-blue-*`, hex di className) kecuali bayangan yang memakai warna tinta.
- `gradient-primary`, `card-hover`, kelas lain dari `globals.css` lama.
- framer-motion untuk dekorasi; fade-in per section.
- Label HURUF KAPITAL di atas judul, satu kata berwarna di judul, deretan kartu identik ber-bayangan, `→` di teks tombol.
- Angka, logo pelanggan, atau testimoni karangan. Klaim fitur yang tidak ada di kode.
- Import komponen dari `components/layout/` (shell lama) ke halaman baru.
