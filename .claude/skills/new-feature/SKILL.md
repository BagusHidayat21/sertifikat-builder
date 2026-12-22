---
name: new-feature
description: Create a new domain feature folder in Certify (src/features/<name>/) with the agreed anatomy — index.ts, types, queries/mutations/storage for the browser, server.ts/server-queries.ts/actions for the server, service, hooks, components — plus wiring into routes, translations, tests and docs. Use when adding a new domain/module or a large feature.
---

# /new-feature — anatomi fitur

Baca `docs/ARCHITECTURE.md` §3–5 dulu. Fitur kecil cukup sebagian file; jangan membuat file kosong "untuk jaga-jaga".

```
src/features/<nama>/
├── index.ts            # API publik untuk fitur lain & client: tipe + fungsi browser. BUKAN modul server
├── types.ts            # tipe domain (union literal, bukan string bebas)
├── selects.ts          # (opsional) daftar kolom select murni, dipakai queries.ts & server.ts
├── queries.ts          # baca dari browser: supabaseClient (anon + session, RLS)
├── mutations.ts        # tulis dari browser, atau panggil /api lewat authFetch
├── storage.ts          # (opsional) helper upload/hapus file Supabase Storage
├── server.ts           # baca di server: import "server-only", cache(), createPublic/SessionServerClient()
├── server-queries.ts   # (opsional) pemisahan query server kompleks dari server.ts
├── actions.ts          # (opsional) Server Actions ("use server"); bisa dipecah ke folder actions/*.ts
├── service.ts          # logika domain murni + service.test.ts
├── hooks/              # use<Nama>Page (interaksi halaman), use<Nama> (pakai ulang)
└── components/         # PascalCase.tsx; client island halaman bila perlu
```

## Langkah

1. Buat `types.ts` dan `service.ts` (logika murni) + `service.test.ts`.
2. Akses data: browser → `queries.ts` / `mutations.ts` / `storage.ts`; server → `server.ts` / `server-queries.ts` / `actions.ts` (aturan `.claude/rules/server-data.md`). Tulis yang dibutuhkan saja.
3. Butuh tabel/kolom baru → `/db-migration` (RLS + grant + test pgTAP).
4. Butuh endpoint dengan service role → `/new-api-route`.
5. Halaman → `/server-page`. `page.tsx` di `src/app/(site)/(main|auth|app)/<url>/`.
6. Teks → `translations/id.ts` + `en.ts` (lihat `.claude/rules/i18n.md`).
7. `index.ts`: ekspor tipe & fungsi yang memang dipakai fitur lain.
8. Docs: tambah baris di tabel fitur `docs/ARCHITECTURE.md` §4. Keputusan besar → ADR.
9. `/verify`.

## Batas impor

Single Source of Truth batas impor: `eslint.config.mjs` — lihat juga `.claude/rules/react-components.md` dan `.claude/rules/server-data.md`.
