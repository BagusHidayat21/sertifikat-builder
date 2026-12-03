# 0002. Data Access Layer per fitur di `server.ts`

- **Status:** Diterima
- **Tanggal:** 2026-12-02
- **Terkait:** ADR 0001, [NEXTJS_BEST_PRACTICES.md §3](../NEXTJS_BEST_PRACTICES.md#3-data-access-layer-dal)

## Konteks

Semua fungsi data di `features/*/queries.ts` terikat ke client Supabase browser (`"use client"`, session localStorage), jadi tidak bisa dipakai di Server Component. Panduan _Data Security_ Next.js menyarankan Data Access Layer: modul khusus server yang memusatkan akses data dan otorisasi.

## Keputusan

- Setiap fitur yang butuh data di server mendapat `src/features/<x>/server.ts`: `import "server-only"`, fungsi dibungkus `cache()` dari React, **tidak** diekspor dari `index.ts`.
- Client server untuk data publik: `createPublicServerClient()` di `src/lib/supabase/server.ts` (anon key, tanpa session, tunduk RLS), sehingga perilakunya sama persis dengan query browser sebelumnya.
- Kolom select yang dipakai bersama dipindah ke modul murni (`features/certificates/selects.ts`).
- ESLint melarang mengimpor `@/lib/supabase/server` dan `@/features/*/server` dari kode client, dan `server-only` memblokirnya saat build.

## Alternatif yang dipertimbangkan

- **Folder `src/server/` terpusat** — memisahkan logika dari fiturnya dan bertentangan dengan struktur per fitur yang sudah disepakati (ARCHITECTURE.md).
- **Service role di Server Component** — melewati RLS. Satu bug saja bisa membocorkan data tenant lain. Ditolak; service role tetap hanya di `src/app/api/**`.

## Konsekuensi

- Query publik ada di dua tempat (browser `queries.ts` dan server `server.ts`) selama masa transisi. Saat halaman pemakai browser-nya sudah server semua, versi browser dihapus.
- Setelah fase 3 (session cookie), `server.ts` juga memakai client ber-session untuk data milik user, dengan pola yang sama.
