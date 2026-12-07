---
name: supabase-perf
description: Audit and optimize Supabase / PostgREST queries in Certify — detect and eliminate N+1 loops, redundant pre-insert SELECTs, multi-phase INSERT+UPDATE chains, 1,000-row cap bugs, and oversized .in() URLs. Use when investigating slow queries, optimizing bulk operations, or reviewing new data-access code.
---

# /supabase-perf — audit & optimasi query Supabase

Gunakan checklist ini saat meninjau atau mengoptimasi query di `src/features/**`, `src/app/api/**`, atau `supabase/migrations/`.

## 1. Cari pola N+1 & query berlebih

Jalankan pencarian cepat di area target:

- `for (` / `.map(async` yang memanggil fungsi dari `queries.ts`, `mutations.ts`, `render-data.ts`, atau `supabase*.from(`.
- `getTemplate` + `getTemplateLayout` berurutan pada ID yang sama (`getTemplate` sudah mengambil `layout_config`).
- `INSERT` diikuti `UPDATE` pada baris yang baru saja dibuat di fungsi yang sama.
- `SELECT` cek duplikat atau cek role/membership yang diulang di tiap iterasi batch.
- Loop `count` (`head: true`) per bulan/kategori/tenant.

## 2. Pola perbaikan standar di Certify

| Masalah                                   | Solusi standar                                                                                                                                                                                                            |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SELECT` di dalam loop berdasarkan ID     | Batch dengan `.in("id", chunk)` lewat `mapInChunks(ids, POSTGREST_IN_CHUNK, 4, ...)` dari `@/lib/utils/chunk` (`POSTGREST_IN_CHUNK = 20` untuk UUID).                                                                     |
| Cek eksistensi lintas banyak tenant       | Query `.select("tenant_id").in("tenant_id", chunk).limit(1000)` per tabel mulai dari tabel terkecil (`templates` → `members` → `certificates`), dan eliminasi ID yang sudah ketemu bila kena cap 1.000 baris.             |
| Bulk `INSERT` + beberapa `UPDATE`         | Selesaikan render/upload aset dengan `xid` lebih dulu, kirim semua URL (`certificate_*`, `score_*`, `pdf_url`) dalam **1 `INSERT`**.                                                                                      |
| Bulk `UPSERT` tabel pendamping            | Buffer lalu panggil batch `.upsert(rows)` per 25–50 baris (contoh: `saveRenderDataMany`).                                                                                                                                 |
| Cek role & cek duplikat per item di batch | Cek role **sekali** sebelum loop; pre-check nomor manual **sekali** via `.in()`; andalkan constraint `UNIQUE` (`23505`) di DB; pakai `select("*")` tanpa join yang tidak perlu; invalidate cache **sekali** setelah loop. |
| Loop `count` per bucket waktu             | Ambil 1 query `select("created_at", { count: "exact" }).limit(1000)` lalu bucket di memori dengan fungsi murni + unit test; fallback ke `head: true` paralel hanya jika `count > 1000`.                                   |
| Partial `UPDATE` per baris di API route   | Gunakan konkurensi terbatas `mapInChunks(items, 1, 5, ...)`, bukan `for ... await` serial.                                                                                                                                |
| RLS lambat per baris                      | Pastikan policy memakai `(select auth.uid())`, bukan `auth.uid()` langsung, dan semua kolom filter/FK/policy punya index.                                                                                                 |

## 3. Verifikasi

1. Pastikan fungsi murni baru (bucketing, chunking, mapping) punya `*.test.ts`.
2. Jalankan `export PATH=$HOME/.nvm/versions/node/v24.22.3/bin:$PATH && pnpm check && pnpm build`.
3. Laporkan jumlah query **sebelum vs sesudah** untuk tiap hotspot yang diperbaiki.
