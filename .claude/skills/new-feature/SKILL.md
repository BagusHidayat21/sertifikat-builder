---
name: new-feature
description: Create a new domain feature folder in Certify (src/features/<name>/) with the agreed anatomy — index.ts, types, queries/mutations for the browser, server.ts DAL, service, hooks, components — plus wiring into routes, translations, tests and docs. Use when adding a new domain/module or a large feature.
---

# /new-feature — anatomi fitur

Baca `docs/ARCHITECTURE.md` §3–5 dulu. Fitur kecil cukup sebagian file; jangan membuat file kosong "untuk jaga-jaga".

```
src/features/<nama>/
├── index.ts        # API publik untuk fitur lain & client: tipe + fungsi browser. BUKAN server.ts
├── types.ts        # tipe domain (union literal, bukan string bebas)
├── selects.ts      # (opsional) daftar kolom select, modul murni, dipakai queries.ts & server.ts
├── queries.ts      # baca dari browser: supabaseClient (anon + session, RLS)
├── mutations.ts    # tulis dari browser, atau panggil /api lewat authFetch
├── server.ts       # baca di server: import "server-only", cache(), createPublicServerClient()
├── service.ts      # logika domain murni + service.test.ts
├── hooks/          # use<Nama>Page (interaksi halaman), use<Nama> (pakai ulang)
└── components/     # PascalCase.tsx; <Nama>View.tsx = client island halaman
```

## Langkah

1. Buat `types.ts` dan `service.ts` (logika murni) + `service.test.ts`.
2. Akses data: browser → `queries.ts` / `mutations.ts`; server → `server.ts` (aturan `.claude/rules/server-data.md`). Tulis yang dibutuhkan saja.
3. Butuh tabel/kolom baru → `/db-migration` (RLS + grant + rollback).
4. Butuh endpoint dengan service role → `/new-api-route`.
5. Halaman → `/server-page`. `page.tsx` di `src/app/(public|dashboard)/<url>/`.
6. Teks → `translations/id.ts` + `en.ts` (prefix key = nama fitur).
7. `index.ts`: ekspor tipe & fungsi yang memang dipakai fitur lain.
8. Docs: tambah baris di tabel fitur `docs/ARCHITECTURE.md` §4. Keputusan besar → ADR.
9. `/verify`.

## Batas impor

- Fitur lain mengimpor lewat `@/features/<nama>` (index), atau `@/features/<nama>/server` dari kode server.
- `components/ui` dan `components/shared` tidak boleh mengimpor fitur (ESLint).
- `lib/` tidak boleh mengimpor fitur (ESLint).
