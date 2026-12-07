---
paths:
  - "supabase/**"
  - "scripts/**/*.sql"
  - "src/features/**/server.ts"
  - "src/lib/supabase/**/*.ts"
  - "src/features/**/queries.ts"
  - "src/features/**/mutations.ts"
  - "src/features/**/service.ts"
  - "src/features/**/render-data.ts"
  - "src/features/**/print-overlay.ts"
---

# Aturan Supabase & Database

## Dua jenis client — jangan tertukar

| Client                       | Lokasi                   | Key                       | Boleh dipakai di                                                             |
| ---------------------------- | ------------------------ | ------------------------- | ---------------------------------------------------------------------------- |
| `supabaseClient`             | `@/lib/supabase/client`  | anon + session browser    | Komponen/hook client. Dibatasi RLS                                           |
| `createPublicServerClient()` | `@/lib/supabase/server`  | anon, tanpa session       | Server Component / DAL `features/*/server.ts`. Dibatasi RLS (sebagai `anon`) |
| `getSupabaseAdmin()`         | `@/lib/auth/server-auth` | service role (bypass RLS) | **Hanya** `src/app/api/**` dan `scripts/**`                                  |

- Query dari client **bergantung penuh pada RLS**. Jangan menulis query client yang hanya aman "karena UI menyembunyikan tombolnya".
- Query publik (halaman `/cek`, `/search`, `/certificate`) tidak boleh `select('*')` pada tabel berisi data pribadi. Sebutkan kolomnya (contoh: `members(id, name, organization)`).
- Selalu filter `tenant_id` untuk data tenant, walaupun RLS sudah membatasi (defense in depth + performa).

## Migrasi (Supabase CLI, folder `supabase/`)

- Skema hanya berubah lewat migrasi di `supabase/migrations/`. File baru **dibuat dengan** `pnpm db:new <nama_snake_case>`; jangan membuat atau mengganti nama file migrasi dengan tangan.
- **Maju saja**: jangan mengubah migrasi yang sudah ada (mungkin sudah diterapkan di server). Perbaikan = migrasi baru.
- Tanpa `begin;`/`commit;` (CLI membungkus tiap file dalam transaksi) dan tanpa `if not exists` (riwayat menjamin sekali jalan).
- Setiap migrasi diuji lokal: `pnpm db:reset && pnpm db:test && pnpm db:lint`. Aturan RLS baru wajib punya test pgTAP di `supabase/tests/database/` yang mencoba menembusnya.
- **Agen tidak menerapkan apa pun ke server** (tidak `db push`, `migration repair`, `db query` tulis, atau MCP `apply_migration`/`execute_sql` yang menulis). Stack lokal boleh di-reset bebas. Server hanya dibaca (MCP / `--read-only`). Penerapan oleh maintainer sesuai [docs/DATABASE.md §5](../../docs/DATABASE.md#5-menerapkan-ke-server).
- Postgres tidak mendukung `CREATE TRIGGER IF NOT EXISTS`.

## Konvensi skema

- Tabel baru di `public`: primary key, `enable row level security`, `GRANT` eksplisit, policy, `comment on table`, index untuk setiap foreign key dan kolom yang dipakai policy.
- **Tidak ada izin otomatis**: default privileges sudah dicabut. Tanpa `GRANT`, request gagal `42501`. `anon` hanya diberi akses di migrasi "public access" (semua akses publik terkumpul di sana).
- Fungsi internal (helper RLS, trigger) di schema `private` (tidak terekspos API). Hanya RPC yang memang dipanggil client yang ada di `public`. Setiap fungsi: `revoke all … from public` lalu `grant execute` ke role yang perlu.
- `SECURITY DEFINER` selalu `set search_path = ''` dan memakai nama lengkap (`public.tabel`).
- Penamaan:
  - policy `<tabel>_<operasi>_<siapa>`;
  - index `<tabel>_<kolom>_idx` / unik `_key`;
  - trigger `<tabel>_set_updated_at`.

## RLS

- Setiap tabel di schema `public` wajib `enable row level security`.
- Policy selalu menyebut role: `to authenticated` / `to anon`.
- Pakai `(select auth.uid())`, bukan `auth.uid()` langsung, supaya dievaluasi sekali per query.
- Cek keanggotaan tenant lewat `private.is_tenant_member(tenant_id [, array['owner','manager']])`. Jangan menyalin subquery di banyak policy.
- Role/izin global ada di `profiles` (kunci = ID akun `auth.users`, bukan email). Kolom privileged (`role`, `subscription`, `is_active`) hanya boleh diubah service role. Ini dijaga **dengan grant**: `authenticated` hanya punya `SELECT` (baris sendiri) pada `profiles`. Jangan menambah grant tulis ke tabel itu.
- `raw_user_meta_data` dikirim client saat signUp: jangan pernah dipakai untuk role atau izin.
- **Trigger/fungsi yang memeriksa siapa pemanggilnya harus `SECURITY INVOKER`.** Pada `SECURITY DEFINER`, `current_user` adalah pemilik fungsi (postgres), sehingga pemeriksaan `current_user in ('postgres', ...)` selalu lolos. Bug ini sudah pernah terjadi.
- Selain pgTAP, uji black-box lewat REST dengan token sungguhan: `pnpm test:rls` ([scripts/dev/test-rls.sh](../../scripts/dev/test-rls.sh)) terhadap stack lokal atau project uji.

## Storage bucket

Semua bucket publik untuk dibaca lewat URL (tanpa daftar file). Tulis: `templates` dan `tenants` hanya user dashboard, `certificates` hanya lewat API (service role), `profile` semua user login. Lihat `supabase/migrations/*_storage.sql`. Nama file baru memakai `generateXIDFilename()` dari `@/lib/utils/generate-xid`, bukan input user.

## Performa & Anti N+1

- **Dilarang N+1 di dalam loop**: jangan memanggil `.from(...)` atau `.rpc(...)` di dalam `for` / `.map(async ...)` per item. Kumpulkan ID/nilai lalu batch dengan `.in()` + `mapInChunks(..., POSTGREST_IN_CHUNK, ...)` dari `@/lib/utils/chunk` (`POSTGREST_IN_CHUNK = 20` untuk UUID agar URL PostgREST tidak melebihi batas proxy 414/400).
- **Jangan double-fetch baris yang sama**: bila query pertama sudah mengambil kolom yang dibutuhkan (mis. `getTemplate` / `getTemplatesByIds` sudah memuat `layout_config`), baca langsung dari hasilnya — jangan menambah query terpisah ke tabel/baris yang sama.
- **Gabungkan multi-phase write & batch upsert**:
  - Jika semua field/URL sudah siap (mis. gambar belakang, thumbnail, PDF), simpan sekaligus dalam **1 `INSERT`** daripada `INSERT` diikuti beberapa `UPDATE` per item.
  - Untuk tabel pendamping pada proses massal (mis. `certificate_render_data`), buffer lalu lakukan batch `.upsert(rows)` per chunk (25–50 baris).
  - Bila update per baris tidak bisa digabung ke 1 `upsert` (mis. partial update kolom berbeda di API route), pakai konkurensi terbatas (`mapInChunks(..., 1, 5, ...)`), bukan loop `await` serial.
- **Hilangkan `SELECT` redundan pada proses massal**:
  - Verifikasi role/keanggotaan tenant **sekali per batch** sebelum loop (RLS tetap menegakkan izin di DB).
  - Andalkan constraint `UNIQUE` Postgres (`error.code === "23505"`) atau 1 pre-check `.in()` ter-batch sebelum loop, bukan 1–2 `SELECT` duplikat per item.
  - Pada bulk `INSERT`, hindari join `RETURNING` yang tidak dipakai (`select("*")` bukan `CERT_SELECT_FULL`) dan panggil invalidasi cache **sekali** di akhir batch.
- **Agregasi/time-series dalam 1 query**: jangan menjalankan loop `count` per bulan/bucket. Ambil 1 query ringan (`select("created_at", { count: "exact" }).limit(1000)`) lalu kelompokkan di memori jika total ≤ 1.000, dan fallback ke query `head: true` paralel hanya saat melebihi 1.000 baris.
- **Waspadai batas 1.000 baris PostgREST**: pada query `.in(...)` lintas banyak tenant/entitas untuk cek eksistensi atau daftar penuh, tangani pemotongan 1.000 baris (paginasi atau eliminasi ID yang sudah ditemukan) agar satu tenant besar tidak menutupi tenant lain.
- **Kolom eksplisit & paralelisasi**: pilih hanya kolom yang dipakai dan bungkus query independen dengan `Promise.all`.
