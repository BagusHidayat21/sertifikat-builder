# Design System & Brand Guide — Certivo (v3)

> **Brand:** Certivo (`certivo.cloud`)
> **Visual Direction:** Editorial Pure-White SaaS · Sculptural Möbius "C" · Liquid-Water Guilloché · Crisp Glass Depth
> **Prinsip Fleksibilitas:** Dokumen ini mengunci **identitas brand, token warna, tipografi, aksesibilitas, dan kebersihan kode** agar seluruh halaman (`(main)`, `(auth)`, `(app)`, `/admin`) konsisten — sementara **susunan layout, jumlah section, dan bentuk komponen bersifat fleksibel** dan bebas berevolusi saat refactor atau redesign.

---

## 1. Identitas Brand & Logo (v3)

- **Simbol — Sculptural Möbius "C":** 3 pita konsentris mulus (*Catmull-Rom → cubic Bézier*) yang saling menganyam, bukaan mulut selaras secara radial (`-27°` atas, `+28°` bawah), dengan garis *guilloché* halus di dalam bidang pita.
  - **Deep Obsidian (`#0B1220` / `#F8FAFC` dark):** lengkung luar & ekor bawah (otoritas & keabadian dokumen).
  - **Royal Cobalt (`#1D4ED8` / `#3B82F6` dark):** pita tengah (kepercayaan & infrastruktur).
  - **Verified Emerald (`#059669` / `#10B981` dark):** lipatan dalam (sinyal keaslian/verifikasi).
- **Wordmark:** `Certivo` menggunakan **Plus Jakarta Sans Bold** (`tracking-[-0.035em]` di UI), tanpa huruf kapital semua.
- **Signature Accent Gradient:** `bg-gradient-to-r from-brand-strong via-brand to-verified` (`#1D4ED8 → #059669`) untuk aksen tipis (scroll progress bar, strip atas kartu utama, indikator progres).

### Sumber Aset Brand (Single Source of Truth)

| Aset | Path | Keterangan |
| --- | --- | --- |
| Komponen UI | `src/components/site/Logo.tsx` | Inline SVG `32×32` + wordmark (`useId()` mask, dark-mode aware) |
| Mark & Lockup | `public/brand/certivo-{mark,logo,logo-white}.svg`, `public/brand/certivo-{mark,logo,logo-stacked}.png`, `public/logo.svg` | Aset vektor & raster resmi |
| OG, Error & Email | `public/headerdark.png` (`1176×396`, transparan) | Dipakai `opengraph-image.tsx`, `global-error.tsx`, dan seluruh template email |
| Favicon Tab | `public/favicon.svg`, `public/favicon.png` (`64×64`) | Simbol `"C"` transparan tanpa border putih (~96% kanvas) |
| Ikon PWA | `public/icons/icon-{192,512}.png`, `icon-maskable-512.png`, `apple-touch-icon.png` | `any` transparan borderless; `maskable` & Apple berlatar putih + safe zone |

> Saat mengubah `public/favicon.*` atau `public/icons/*`, **naikkan `VERSION` di `public/sw.js`** agar cache Service Worker lama terhapus.

---

## 2. Filosofi Visual (Aturan 80 / 10 / 10)

- **~80% Dominant Pure White (`bg-paper`):** Kanvas putih bersih memberi ruang napas lega dan rasa modern-resmi.
- **~10% Structural Surfaces & Hairlines (`bg-surface`, `border-line`):** Permukaan alabaster halus (`#F8FAFC`) dan border `1px` (`#E2E8F0`) untuk pemisahan yang ringan tanpa kotak berat berlapis bayangan.
- **~10% Ink & Precision Accents:** Tinta obsidian (`#0B1220`), biru Cobalt (`#1D4ED8`) untuk aksi & fokus, serta hijau Emerald (`#059669`) khusus sinyal sah/terverifikasi.
- **Pembukaan Bersih:** Hindari pil eyebrow / label HURUF KAPITAL di atas judul utama; mulai langsung dengan heading yang kuat dan ritme ruang atas yang ringkas.

---

## 3. Token Warna (`src/app/(site)/site.css`)

Seluruh warna UI **wajib** memakai token Tailwind (tanpa warna mentah seperti `bg-gray-*`/`text-blue-*` dan tanpa `dark:` untuk warna — mode gelap otomatis lewat token; pengecualian tunggal: fill SVG di `Logo.tsx`). Gunakan `className="theme-light"` untuk area kertas sertifikat agar tetap putih di mode gelap.

### Light Mode (Default)

| Role | Token CSS | Kelas Tailwind | HEX | RGB Channel | Kontras vs `#FFF` | Penggunaan |
| --- | --- | --- | --- | --- | --- | --- |
| **Canvas Utama** | `--c-paper` | `bg-paper` | `#FFFFFF` | `255 255 255` | — | Latar halaman & panel di atas surface |
| **Surface Sekunder** | `--c-surface` | `bg-surface` | `#F8FAFC` | `248 250 252` | 1.04:1 | Pita section, area kerja dashboard, kotak dalam |
| **Primary Ink** | `--c-ink` | `text-ink` | `#0B1220` | `11 18 32` | **18.6:1 (AAA)** | Judul, wordmark, teks utama, tombol gelap |
| **Secondary Ink** | `--c-ink-soft` | `text-ink-soft` | `#475569` | `71 85 105` | **7.5:1 (AAA)** | Lead, teks pendukung, metadata |
| **Hairline Border** | `--c-line` | `border-line` | `#E2E8F0` | `226 232 240` | — | Garis `1px`, divider, benang kanvas netral |
| **Brand Accent** | `--c-brand` | `text-brand`, `bg-brand/10` | `#1D4ED8` | `29 78 216` | **6.7:1 (AA+)** | Aksen aktif, ikon, sorotan, fokus |
| **Primary Action** | `--c-brand-strong` | `bg-brand-strong` | `#1D4ED8` | `29 78 216` | **6.7:1** (`#FFF`) | Tombol CTA utama, tautan aktif |
| **On Brand** | `--c-on-brand` | `text-brand-on` | `#FFFFFF` | `255 255 255` | — | Teks di atas `bg-brand-strong` |
| **Verified / Valid** | `--c-verified` | `text-verified`, `bg-verified/10` | `#059669` | `5 150 105` | **3.8:1** (badge) | Status sertifikat sah, centang, sinyal QR valid |
| **Warning** | `--c-warning` | `text-warning`, `bg-warning/10` | `#B45309` | `180 83 9` | **5.0:1 (AA)** | Peringatan, perlu tinjauan |
| **Danger** | `--c-danger` | `text-danger`, `bg-danger/10` | `#DC2626` | `220 38 38` | **4.8:1 (AA)** | Error, kedaluwarsa, aksi hapus |

### Dark Mode (`.dark`)

| Role | Token CSS | HEX | RGB Channel |
| --- | --- | --- | --- |
| **Canvas Utama** | `--c-paper` | `#090F1A` | `9 15 26` |
| **Surface Sekunder** | `--c-surface` | `#0F172A` | `15 23 42` |
| **Primary Ink** | `--c-ink` | `#F8FAFC` | `248 250 252` |
| **Secondary Ink** | `--c-ink-soft` | `#94A3B8` | `148 163 184` |
| **Hairline Border** | `--c-line` | `#1E293B` | `30 41 59` |
| **Brand Accent** | `--c-brand` | `#60A5FA` | `96 165 250` |
| **Primary Action** | `--c-brand-strong` | `#3B82F6` | `59 130 246` |
| **On Brand** | `--c-on-brand` | `#FFFFFF` | `255 255 255` |
| **Verified / Valid** | `--c-verified` | `#34D399` | `52 211 153` |
| **Warning** | `--c-warning` | `#FBBF24` | `251 191 36` |
| **Danger** | `--c-danger` | `#F87171` | `248 113 113` |

- Tema disimpan di `localStorage["ecert-theme"]` (default terang), dipasang sebelum paint oleh `ThemeInitScript` / `ThemeRestore`.
- `scroll-padding-top` sama persis dengan `--site-header-height` (`4.25rem`). Jangan ditambah agar anchor/navigasi Next.js tidak salah gulir.

---

## 4. Tipografi

- **UI & Heading:** `Plus Jakarta Sans` (`font-sans`, `word-spacing: 0.08em`).
- **Kertas Sertifikat Saja:** `Domine` (`font-certificate`), hanya untuk ilustrasi/pratinjau kertas sertifikat.
- **Data Teknis:** `font-mono` untuk nomor seri, URL verifikasi, kode, metrik, dan role teknis.
- Jangan mengubah `html { font-size }`.

| Skala | Acuan Kelas |
| --- | --- |
| **Hero H1** | `text-[clamp(2.5rem,4.35vw,4.35rem)] font-bold leading-[1.03] tracking-[-0.04em] text-ink text-balance` |
| **Section H2** | `text-[clamp(1.75rem,2.6vw,2.5rem)] font-bold leading-[1.12] tracking-[-0.03em] text-ink text-balance` |
| **Page / Dashboard H1** | `text-[1.625rem] sm:text-[2.25rem] font-bold leading-tight tracking-[-0.025em] text-ink` |
| **Card / Panel H3** | `text-base sm:text-lg font-semibold tracking-[-0.015em] text-ink` |
| **Lead** | `text-base sm:text-[1.0625rem] leading-relaxed text-ink-soft text-pretty max-w-[48ch]` |
| **Body** | `text-sm sm:text-[0.9375rem] leading-relaxed` |

---

## 5. Bentuk, Elevasi & Bahasa Visual Hero (Referensi Fleksibel)

Bagian ini menjadi **bahasa desain acuan** dari Hero yang sudah disetujui — boleh diadaptasi sesuai kebutuhan tiap halaman saat refactor:

- **Kontainer Publik (`<Container>`):** `max-w-[1360px] px-4 sm:px-6 lg:px-8`; tinggi sticky header `--site-header-height: 4.25rem`.
- **Radius Berjenjang:**
  - `3px`: kertas sertifikat fisik/pratinjau.
  - `10px` (`rounded-[10px]`): tombol standar (`buttonStyles`) & input umum.
  - `12px` (`rounded-xl`): sub-panel, tombol submit di dalam kapsul, nav aktif.
  - `16px` (`rounded-2xl`): kartu konten, kapsul verifikasi, kartu mengambang, panel dashboard (`Panel`).
  - `24px–32px` (`rounded-3xl`): showcase besar & blok CTA penutup.
  - `9999px` (`rounded-full`): pill CTA Hero, badge status, indikator progres, avatar.
- **Permukaan & Bayangan:**
  - Default datar: `border border-line bg-paper` tanpa bayangan.
  - Kapsul aksi utama (Verify / Search): `rounded-2xl border border-line bg-paper/95 p-1.5 shadow-[0_14px_34px_-18px_rgb(11_18_32/0.16),0_1px_3px_rgb(11_18_32/0.04)] focus-within:border-brand/60`, tombol submit gelap `bg-ink text-paper hover:bg-brand-strong hover:text-brand-on`.
  - Kartu panggung / frosted floating: `bg-paper/95 backdrop-blur-xl border-line/95` + bayangan tinta halus + strip atas `h-1 bg-gradient-to-r from-brand-strong via-brand to-verified`.
- **Header Arsitektural (`SiteHeader` + `HeaderShell`):** sticky full-width transparan ringan → frosted glass saat scroll + garis progres `1.5px` gradien brand→verified.
- **Kanvas Guilloché Cair (`HeroKineticCanvas`):** kurva halus `quadraticCurveTo` + dorongan Gaussian seperti air (`sigma = 155`), opasitas tenang (*idle* Emerald `0.16`, Cobalt `0.14`, garis `0.58`; *hover* `+0.22`). Gunakan hanya pada Hero / panggung brand khusus — **jangan** di belakang tabel, form panjang, atau dashboard.

---

## 6. Konsistensi Lintas Area (Bukan Template Kaku)

- **Halaman Publik (`(main)` — `/`, `/search`, `/verify`, `/about`, `/faq`):** dominan `bg-paper` berselang `bg-surface` + `border-line`, `<Container>` `1360px`, kapsul cari/verifikasi seragam dengan Hero, status sah memakai `verified`. Halaman data orang (`/verify/[...certificate_no]`) wajib `robots: { index: false }`.
- **Halaman Auth (`(auth)` — `/login`, `/register`, dll.):** form bersih di `bg-paper` + showcase tenang di `bg-surface` (mengikuti palet, radius, dan `<Logo />` v3).
- **Dashboard & Admin (`(app)` — `/dashboard`, `/org/[org]/*`, `/admin/*`):** lebih padat untuk kerja harian: area kerja `bg-surface`, sidebar & `Panel` `bg-paper border-line rounded-2xl`, nav aktif `bg-brand/10` + aksen `brand-strong`, tanpa efek parallax/kanvas berat.

---

## 7. Gerak, Aksesibilitas & Guardrail Kode

- **Server-First:** Server Component default; `"use client"` hanya untuk island kecil yang perlu state/event.
- **Gerak:** hormati `prefers-reduced-motion` di semua animasi/kanvas/parallax/marquee (`motion-reduce:hidden` atau `matchMedia`). Dialog/sheet Radix pakai keyframe `animate-in`/`animate-out` (`tailwindcss-animate`), bukan `transition`. Tanpa library animasi tambahan untuk dekorasi.
- **Aksesibilitas:** satu `<h1>` per halaman, landmark semantik (`<header>`, `<main>`, `<section aria-labelledby>`, `<nav aria-label>`), `:focus-visible` selalu terlihat, tombol ikon punya `aria-label`, ikon dekoratif `aria-hidden`, kontras AA terang + gelap, lolos cek E2E axe (`1440px`, `820px`, `375px`).
- **Teks & Integritas:** semua teks UI lewat `getT()` / `useLanguage().t` di `id.ts` dan `en.ts`; data berulang di `content.ts`; tanpa angka, logo pelanggan, atau testimoni karangan; tanpa `!important` atau selector atribut global di `site.css`.
