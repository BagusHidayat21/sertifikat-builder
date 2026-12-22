---
paths:
  - "src/app/**/page.tsx"
  - "src/app/**/layout.tsx"
  - "src/app/**/not-found.tsx"
  - "src/app/**/error.tsx"
  - "src/app/**/loading.tsx"
  - "src/app/*.ts"
  - "src/app/*.tsx"
  - "src/proxy.ts"
---

# Aturan App Router (`src/app/**`)

Next.js 16 berbeda dari data latih. Sebelum memakai API Next, baca bagiannya di `node_modules/next/dist/docs/`. Pedoman lengkap proyek: `docs/NEXTJS_BEST_PRACTICES.md`.

## Satu root layout & route groups

- Satu root layout: `src/app/(site)/layout.tsx` (+ `src/app/(site)/site.css`). Semua halaman berada di bawah `(site)` dengan tiga route group:
  - `(main)`: halaman publik (`/`, `/about`, `/faq`, `/search`, `/verify/[...certificate_no]`, `/c/...`).
  - `(auth)`: alur akun & undangan (`/login`, `/register`, `/forgot-password`, `/reset-password`, `/auth/...`, `/invite/...`).
  - `(app)`: halaman authenticated (`/account`, `/dashboard`, `/my-certificates`, `/org/[org]/...`).
- Aturan tampilan & token: `.claude/rules/site-design.md`.
- `src/app/global-not-found.tsx` menangani URL yang tidak ada; `notFound()` di dalam grup memakai `not-found.tsx` grup itu.

## page.tsx & layout.tsx

- **Server Component secara default.** Jangan menaruh `"use client"` di `page.tsx` atau `layout.tsx`. Bagian interaktif → komponen client island (`"use client"`) di `features/<fitur>/components/`.
- Halaman tipis (< 60 baris): `await params` → panggil DAL `@/features/<x>/server` → `notFound()` bila kosong → render view.
- Ketik props dengan helper global: `PageProps<"/verify/[...certificate_no]">`, `LayoutProps<"/...">`. `params` dan `searchParams` adalah **Promise**.
- Props ke client component harus serializable dan seminimal mungkin.
- Alur konversi/halaman server baru: ikuti `.claude/skills/server-page/SKILL.md` (`/server-page`).

## Metadata

- Setiap halaman publik mengekspor `metadata` atau `generateMetadata`.
- `generateMetadata` memakai fungsi DAL yang sama dengan halaman (sudah di-`cache()`, jadi query tidak dobel).
- Data orang (sertifikat, peserta) → `robots: { index: false, follow: false }`. Jangan menambah path itu ke Disallow `robots.ts`.
- Judul cukup bagian khususnya; template judul ada di root layout (`%s | Certify`). Teks metadata lewat `getT()` (lihat `.claude/rules/i18n.md`).

## Status & navigasi

- Tidak ditemukan → `notFound()` (dari `next/navigation`). Redirect server → `redirect()`.
- Jangan menambah `loading.tsx` di rute yang harus mengembalikan 404 asli (streaming memulai respons dengan 200).
- `error.tsx` wajib `"use client"`, menerima `{ error: unknown; retry: () => void }`, dan memanggil `retry()` (bukan `reset()`). `(main)/error.tsx` dan `(app)/error.tsx` memakai `SegmentErrorView` (`@/components/site/SegmentErrorView`).
- `typedRoutes` aktif: `href` harus rute yang ada. String dinamis yang sudah divalidasi → `as Route` + komentar.

## proxy.ts

- `src/proxy.ts` sudah me-refresh session cookie Supabase (ADR 0007) agar Server Component selalu menerima token valid, serta me-redirect link lama `/c/{xid}` ke `/c/redirect/{xid}`.
- Hanya untuk operasi murah — **bukan** lapisan otorisasi. Cek akses tetap di DAL (`src/lib/auth/session.ts`), API guard, dan RLS.
- Selalu berjalan di Node.js; jangan mengekspor `runtime`.
