# PWA (Progressive Web App)

Certify bisa **dipasang** ke layar utama (Chrome/Edge di desktop dan Android, "Add to Home Screen" di iOS) dan menampilkan halaman **offline** bila tidak ada koneksi. Aplikasi ini tidak bekerja offline secara penuh: data sertifikat selalu butuh server.

Mengikuti [panduan PWA Next.js](https://nextjs.org/docs/app/guides/progressive-web-apps). Push notification **tidak** diimplementasikan.

## Komponen

| File                                                                                                    | Peran                                                                                                                                      |
| ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| [`src/app/manifest.ts`](../src/app/manifest.ts)                                                         | Web app manifest, disajikan di `/manifest.webmanifest` dan di-link otomatis oleh Next.js                                                   |
| [`public/icons/`](../public/icons/)                                                                     | Ikon: `icon-192.png`, `icon-512.png` (purpose `any`), `icon-maskable-512.png`, `apple-touch-icon.png` (180px, iOS)                         |
| [`public/sw.js`](../public/sw.js)                                                                       | Service worker (JavaScript biasa, tidak lewat bundler)                                                                                     |
| [`public/offline.html`](../public/offline.html)                                                         | Halaman mandiri (HTML + CSS inline, dua bahasa) yang ditampilkan saat navigasi gagal karena offline                                        |
| [`src/components/shared/ServiceWorkerRegister.tsx`](../src/components/shared/ServiceWorkerRegister.tsx) | Mendaftarkan `/sw.js` di production; di development aktif membatalkan registrasi SW dan menghapus cache `certify-*` agar chunk dev tidak basi. Dipasang di root layout tunggal (`src/app/(site)/layout.tsx`) |
| [`next.config.js`](../next.config.js)                                                                   | Header khusus `/sw.js`: `Cache-Control: no-cache`, CSP `script-src 'self'`                                                                 |
| [`scripts/dev/generate-pwa-icons.js`](../scripts/dev/generate-pwa-icons.js)                             | Membuat ulang semua ikon dari `public/favicon.png` (`pnpm pwa:icons`)                                                                      |

## Aturan service worker (jangan dilanggar)

Service worker berjalan di sisi browser dan bisa menyajikan data lama ke pengguna, sehingga sengaja dibuat kecil:

1. **Yang di-cache:** hanya aset statis ber-hash `/_next/static/**` dan `/icons/**` (cache-first), plus `offline.html`, `icon-192.png`, `favicon.png` saat install.
2. **Tidak pernah di-cache:** HTML halaman (navigasi selalu ke jaringan; offline.html hanya muncul saat jaringan gagal), `/api/*`, dan semua origin lain (Supabase, font, dll). Dengan begitu pengguna yang login tidak mungkin melihat data basi atau data pengguna lain.
3. Hanya request `GET` dari origin yang sama yang disentuh.
4. **Setiap kali mengubah `public/sw.js`, naikkan `VERSION`** di bagian atasnya (saat ini `VERSION = "v2"`, cache `certify-static-v2`). Cache lama dengan versi berbeda dihapus saat service worker baru aktif.
5. Perubahan pada `manifest.ts` atau ikon tidak butuh menaikkan versi, tetapi browser yang sudah memasang aplikasi memperbaruinya perlahan.

Service worker melewati caching pada `localhost`/`127.0.0.1` (`IS_LOCALHOST` di `public/sw.js`), dan `ServiceWorkerRegister.tsx` membatalkan registrasi SW saat `pnpm dev` agar hot reload tidak menyajikan data basi. Untuk mencobanya lokal: `pnpm build && pnpm start`, lalu buka `http://localhost:3000` (localhost dianggap aman, HTTPS tidak wajib). Di server production wajib HTTPS.

## Cara menguji

**Otomatis (saat fitur ini dibuat, memakai Chrome headless):** service worker `activated` dengan scope `/`, cache `certify-static-v2` (versi saat ini) terisi di non-localhost, `Page.getInstallabilityErrors` kosong, manifest tanpa galat, halaman offline tampil saat server dimatikan, dan `/api/*` tidak masuk cache.

**Manual di Chrome:**

1. `pnpm build && pnpm start`, buka `http://localhost:3000`.
2. DevTools → **Application**: _Manifest_ (tidak ada peringatan, ikon tampil), _Service workers_ (status _activated_).
3. Ikon "Install" muncul di address bar. Pasang, dan aplikasi terbuka tanpa address bar.
4. Application → Service workers → centang **Offline** (atau matikan server), muat ulang halaman mana saja: halaman "Anda sedang offline" tampil.
5. (Opsional) Lighthouse → kategori _Progressive Web App_.

**iOS:** Safari → Bagikan → _Add to Home Screen_. iOS memakai `apple-touch-icon.png` dan meta `apple-mobile-web-app-*` yang diatur di root layout (`src/app/(site)/layout.tsx`).

## Mengganti logo / nama

1. Ganti `public/favicon.png` (logo bundar persegi, ≥512px, latar transparan/putih) lalu `pnpm pwa:icons`, atau taruh ikon sendiri dengan nama yang sama di `public/icons/`.
2. Nama, warna, dan deskripsi ada di `src/app/manifest.ts`. `theme_color` harus sama dengan `themeColor` di root layout (`#127FE8` di `(site)`).
3. Teks halaman offline ada langsung di `public/offline.html`.

## Pengembangan lanjutan (belum dikerjakan)

- Tombol "Pasang aplikasi" kustom (`beforeinstallprompt`). Panduan Next.js tidak menyarankannya karena tidak lintas browser.
- Push notification (butuh kunci VAPID dan tabel langganan; route `/api/push/subscribe` tidak ada).
- Cache offline untuk halaman tertentu (mis. daftar sertifikat). Pertimbangkan Serwist, dan pikirkan dulu isu data basi dan data antar-pengguna.
