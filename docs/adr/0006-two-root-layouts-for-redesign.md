# 0006. Dua root layout untuk membangun ulang frontend

- **Status:** Diterima
- **Tanggal:** 2026-12-02
- **Terkait:** branch `feat/redesign-landing`, [DESIGN_SYSTEM.md](../DESIGN_SYSTEM.md), ROADMAP fase R1–R6

## Konteks

Frontend dibangun ulang dari nol dengan design system baru. Stylesheet lama `globals.css` (2.406 baris, 516 `!important`) memaksa aturan ke semua elemen:

- `html { font-size: 14px }`;
- `[class*="border-"] { border-color: … !important }`;
- `* { transition-duration: 0s !important }`;
- aturan khusus untuk setiap `<header>`.

Halaman baru tidak bisa tampil benar di bawah CSS itu. Menulis ulang semua halaman sekaligus terlalu besar untuk satu rilis.

Di App Router, stylesheet yang sudah dimuat tidak dilepas saat navigasi client. Jadi memuat `globals.css` hanya di sebagian layout tetap membuatnya bocor ke halaman lain setelah berpindah lewat `<Link>`.

## Keputusan

Kita memakai **dua root layout**:

- `src/app/(site)/layout.tsx` untuk desain baru, dengan `site.css`;
- `src/app/(legacy)/layout.tsx` untuk semua halaman lama, dengan `globals.css` lama.

Berpindah antar root layout selalu full page load (perilaku resmi Next.js), sehingga kedua stylesheet tidak pernah aktif bersamaan.

Halaman dipindah dari `(legacy)` ke `(site)` satu per satu. Setelah `(legacy)` kosong, folder dan `globals.css` dihapus. `experimental.globalNotFound` + `app/global-not-found.tsx` menangani URL yang tidak ada, karena tidak ada lagi satu root layout bersama.

## Alternatif yang dipertimbangkan

- **Membersihkan `globals.css` dulu, satu root.** Setiap perubahan aturan global bisa merusak halaman dashboard yang belum didesain ulang, dan kerjanya ganda karena halaman itu nanti tetap ditulis ulang.
- **Scope CSS lama di bawah satu kelas (`.legacy …`).** Butuh menulis ulang 2.400 baris selector dengan `!important`. Rawan, dan hasilnya tetap dibuang.
- **Desain baru di bawah CSS lama dengan `!important` tandingan.** Mengulang masalah yang sama.

## Konsekuensi

- Positif:
  - desain baru bersih dari awal;
  - halaman lama tidak berubah sama sekali;
  - setiap halaman bisa di-merge sendiri.
- Negatif:
  - berpindah antara halaman baru dan lama memuat ulang halaman penuh (sedikit lebih lambat);
  - ada dua set provider dan font selama masa transisi;
  - `globalNotFound` masih fitur eksperimental Next.js.
- Pembaruan (R2–R4): semua halaman tamu sudah pindah. `(site)` sekarang dibagi menjadi route group `(main)` (header + footer) dan `(auth)` (form akun), masing-masing dengan layout bersarang di bawah root `(site)`. Pindah antara keduanya tidak memicu full page load karena root layout-nya sama. `(legacy)` tinggal berisi dashboard.
- Berikutnya: fase R5–R6 di [ROADMAP](../ROADMAP.md). Tailwind 4 dimigrasi setelah `(legacy)` dihapus, karena tanpa CSS lama migrasinya jauh lebih sederhana.
