# 0001. Halaman publik server-first

- **Status:** Diterima
- **Tanggal:** 2026-12-02
- **Terkait:** ROADMAP fase 1 dan 2, [NEXTJS_BEST_PRACTICES.md §2](../NEXTJS_BEST_PRACTICES.md#2-server-component-dulu-client-seperlunya)

## Konteks

Semua 17 halaman adalah client component yang mengambil data di `useEffect`. Akibatnya:

- halaman verifikasi `/cek/[nomor]`, yang paling sering dibagikan, mengirim HTML kosong, lalu memuat data dari browser (lambat, tanpa preview tautan);
- sertifikat yang tidak ada tetap mengembalikan HTTP 200;
- judul diatur dengan `document.title` + `setTimeout` berulang;
- short link `/c/{id}` butuh dua putaran (render client, lalu `router.replace`).

## Keputusan

Halaman publik dirender sebagai **Server Component**. Data diambil di server lewat DAL (ADR 0002), dan interaksi (unduh, bagikan, animasi) dipindah ke _client island_ `XxxView`. Metadata lewat `generateMetadata`; 404 lewat `notFound()`; short link lewat `redirect()`.

Rute verifikasi **tidak** memakai `loading.tsx`, karena streaming memulai respons dengan 200 sehingga `notFound()` tidak bisa lagi mengubah status.

## Alternatif yang dipertimbangkan

- **Tetap client, tambah `metadata` statis saja** — tidak memperbaiki status 404, preview tautan, ataupun waktu muat.
- **Konversi semua halaman sekaligus** — terhalang session di localStorage (dashboard) dan bahasa di localStorage (teks UI). Risiko regresi terlalu besar tanpa test.

## Konsekuensi

- Positif: HTML berisi data sertifikat (SSR), status 404 benar, Open Graph image untuk preview tautan, satu redirect untuk short link.
- Negatif: halaman verifikasi kini dirender per request (ƒ), sehingga ada beban server kecil. Akan dikurangi dengan `"use cache"` di fase 4.
- Teks pada halaman tetap berbahasa yang dipilih di client; judul tab sementara berbahasa Inggris statis (fase 2).
