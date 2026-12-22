# CLAUDE.md — Certify

Platform e-certificate: tenant (organisasi) mengunggah template, mengatur layout (teks/foto/QR) di editor kanvas, generate sertifikat massal dari data peserta/Excel, kirim via email, dan publik memverifikasi di `/cek/[nomor]`. Gambaran fitur: [README.md](README.md). Onboarding: [CONTRIBUTING.md](CONTRIBUTING.md). Indeks dokumentasi: [docs/README.md](docs/README.md).

Stack: Next.js 16 (App Router, `src/`, Turbopack), React 19, TypeScript strict, Tailwind 3 + shadcn/ui, Supabase **self-hosted** (Postgres + Auth + Storage), nodemailer, PM2. Test: Vitest + Playwright. Package manager: **pnpm 10** saja.

@AGENTS.md

> Blok di AGENTS.md ditulis ulang oleh `next dev`. Intinya: API Next.js 16 berbeda dari data latih. **Sebelum menulis kode Next.js, baca bagian terkait di `node_modules/next/dist/docs/`** (versi persis yang terpasang). Pedoman proyek: [docs/NEXTJS_BEST_PRACTICES.md](docs/NEXTJS_BEST_PRACTICES.md).

## Perintah

> Node tidak ada di PATH default mesin ini. Awali perintah dengan:
> `export PATH=$HOME/.nvm/versions/node/v24.22.3/bin:$PATH`
>
> Pakai **pnpm**, bukan `npm`/`npx`/`yarn` (`pnpm add`, `pnpm exec`, `pnpm dlx`). Lockfile satu-satunya: `pnpm-lock.yaml`. Setting pnpm ada di `pnpm-workspace.yaml`, config Prettier di `package.json`. Jangan menambah file/folder baru di root tanpa alasan ([docs/ARCHITECTURE.md §2](docs/ARCHITECTURE.md#2-struktur-sekarang)).

| Tujuan             | Perintah                                                                                          |
| ------------------ | ------------------------------------------------------------------------------------------------- |
| Dev server         | `pnpm dev` (http://localhost:3000)                                                                |
| Pemeriksaan cepat  | `pnpm check` = typecheck + lint + test                                                            |
| Typecheck          | `pnpm typecheck` (`next typegen` + `tsc`; tipe rute ikut dicek)                                   |
| Lint               | `pnpm lint` (0 error; ±80 warning lama adalah backlog)                                            |
| Unit test          | `pnpm test` / `pnpm test:watch` / `pnpm test:coverage`                                            |
| E2E smoke          | `pnpm test:e2e` (lihat [docs/TESTING.md](docs/TESTING.md))                                        |
| Build production   | `pnpm build` — **wajib lolos sebelum commit**                                                     |
| Format             | `pnpm format` / `pnpm format:check`                                                               |
| File tak terpakai  | `pnpm find:unused`                                                                                |
| Audit dependency   | `pnpm audit --prod`                                                                               |
| Kelola role user   | `pnpm user:role <email> <role>` ([scripts/README.md](scripts/README.md))                          |
| DB lokal (Docker)  | `pnpm db:start` / `db:status` / `db:stop`; seed login `owner@certify.local` / `certify-local-dev` |
| Migrasi baru       | `pnpm db:new <nama> < /dev/null` lalu `pnpm db:reset && pnpm db:test && pnpm db:lint`             |
| Uji RLS lewat REST | `pnpm test:rls` (lokal atau project uji; perintah di header skripnya)                             |

Langkah verifikasi lengkap: skill `/verify` ([.claude/skills/verify](.claude/skills/verify/SKILL.md)).

## Peta kode

- `src/app/` — **routing saja**, dengan satu root layout `(site)/` (`site.css`):
  - `(site)/(main)/` = halaman dengan header + footer (`/`, about, faq, search, verify, c/redirect).
  - `(site)/(auth)/` = login, register, forgot-password, reset-password, auth/callback, invite.
  - `(site)/(app)/` = dashboard di balik login: `/dashboard`, `/account`, `/my-certificates`, `/org/[org]/…` (shell di `components/app/`).
  - `api/**/route.ts` = endpoint publik di internet. `page.tsx` tipis.
  - File konvensi: `global-not-found.tsx`, `global-error.tsx`, `not-found.tsx`/`error.tsx` per grup, `robots.ts`, `sitemap.ts`, `manifest.ts`, `(site)/opengraph-image.tsx`.
- `src/features/<domain>/` — logika per domain: `types.ts`, `queries.ts`, `mutations.ts` (client, anon + RLS), `server.ts` (**server-only** DAL), `server-queries.ts`, `actions.ts` / `actions/`, `service.ts`, `storage.ts`, `hooks/`, `components/`, `index.ts`. Domain: auth, profile, tenants, members, templates, certificates, search, verification, marketing (landing, FAQ, Tentang).
- `src/components/` — `site/` (shell publik: header, footer, `buttonStyles`, `inputStyles`, `SegmentErrorView`, toggle), `app/` (shell dashboard), `ui/` (shadcn), `shared/` (generik). Tanpa logika bisnis.
- `src/lib/` — `auth/server-auth.ts` (guard API, server-only), `auth/session.ts` (session cookie SSR), `auth/permissions.ts` (blueprint RBAC), `supabase/client.ts` (client browser), `supabase/server.ts` (client server anon, server-only), `supabase/storage-paths.ts`, `supabase/storage-cleanup.ts`, `api/auth-fetch.ts`, `email/`, `security/`, `render/`, `utils/`.
- `src/contexts/` — `AuthContext.tsx` (ramping: `{ initialized, isAuthenticated, signIn, signInWithOAuth, signOut }`), `language/` (id/en; `server.ts` = `getLanguage()`/`getT()` dari cookie). `src/hooks/` — hook generik (`useDebounce`, `useCopyToClipboard`, `useActionDone`). `src/proxy.ts` — refresh session cookie & redirect `/c/{xid}`.
- `e2e/` — Playwright. Unit test di samping file: `*.test.ts`.
- `supabase/` — skema sebagai kode (Supabase CLI): `migrations/`, `seed.sql` (data dev lokal), `tests/database/` (pgTAP), `config.jsonc` (stack lokal). `scripts/` — alat Node.

**Mau menaruh kode baru?** [docs/ARCHITECTURE.md §3](docs/ARCHITECTURE.md#3-mau-menaruh-kode-baru-lihat-tabel-ini). Batas lapisan dijaga ESLint (`no-restricted-imports`).

## Frontend baru: aturan yang berlaku

Frontend sedang dibangun ulang dari nol. **Aturan di bagian ini dan di [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) mengalahkan pola apa pun dari kode lama atau branch lama.** Bila ada yang bertentangan, ikuti aturan baru.

- Halaman baru dan halaman yang didesain ulang ada di `src/app/(site)/`. Kode di `src/app/(legacy)/` dan komponen yang hanya dipakai di sana **dibekukan**: boleh dibaca dan diperbaiki bugnya, tetapi bukan contoh, dan tidak diberi fitur baru. Semuanya dihapus di fase R6 ([ROADMAP](docs/ROADMAP.md)).
- **Dilarang di kode baru** (semua ini ada di kode lama, jangan ditiru):
  - CSS global dengan `!important`, selector atribut (`[class*=…]`), atau aturan untuk tag (`header`, `*`);
  - mengubah `html { font-size }`;
  - `document.title`;
  - fetch data halaman di `useEffect`;
  - `"use client"` di `page.tsx` atau `layout.tsx`;
  - trik `mounted` / `safeT(key, fallback)`;
  - warna mentah Tailwind (`bg-gray-800`, `text-blue-500`, `dark:bg-…`) alih-alih token;
  - framer-motion untuk animasi dekoratif;
  - komponen lebih dari 300 baris.
- **Wajib di kode baru:**
  - Server Component default; island client sekecil mungkin dan diberi nama jelas;
  - warna, font, radius hanya dari token ([DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md)), dan mode gelap lewat token, bukan `dark:` per elemen;
  - teks lewat `getT()` (server) atau `useLanguage().t` (client) dengan key bertipe, di kedua file terjemahan;
  - satu section = satu file; data berulang (daftar langkah, fitur, FAQ) di `content.ts`, bukan di JSX;
  - aksesibilitas: HTML semantik, fokus keyboard terlihat, `prefers-reduced-motion`, kontras AA;
  - tidak ada angka, logo pelanggan, atau testimoni karangan.

## Server vs Client (Next.js 16)

1. **Server Component adalah default.** `"use client"` hanya di _client island_ yang butuh state/efek/event. Pola: `page.tsx` server → ambil data → render `<XxxView data={...} />` client. Resep: skill `/server-page`.
2. **Data di server lewat DAL**: `features/<x>/server.ts` dengan `import "server-only"` dan `cache()` dari React. Jangan di-export dari `index.ts`. Client publik di server: `createPublicServerClient()` (anon, tunduk RLS).
3. `params`, `searchParams`, `cookies()`, `headers()` adalah **Promise**: selalu `await`. Ketik halaman dengan `PageProps<"/rute/[param]">`.
4. Judul & SEO lewat `metadata` / `generateMetadata`, **bukan** `document.title`. Halaman berisi data orang (`/cek`, `/certificate`) diberi `robots: { index: false }`.
5. 404 dengan `notFound()`, redirect dengan `redirect()`. Jangan pasang `loading.tsx` di rute yang harus mengembalikan status 404 asli (streaming selalu mulai dengan 200).
6. Rute bertipe (`typedRoutes`): `href` berupa string literal rute yang ada; string dinamis yang sudah divalidasi boleh `as Route`.

## Aturan wajib (keamanan)

1. **Setiap `route.ts` wajib cek auth di awal handler** memakai helper `src/lib/auth/server-auth.ts` (`requireUser` / `requireRole` / `requireTenantAccess` / `checkTenantAccess` / `internalOnly`). Route publik diberi komentar `// PUBLIC: <alasan>`. Server Action (bila nanti dipakai) juga wajib cek auth sendiri.
2. **Identitas selalu dari token, bukan dari body/query.** Jangan memakai `email`, `user_id`, `role`, `tenant_id` milik "diri sendiri" yang dikirim client.
3. **Batas keamanan = keanggotaan tenant**, bukan role global. Role global `owner` bisa didapat gratis lewat demo subscription.
4. `SUPABASE_SERVICE_ROLE_KEY` hanya di `src/app/api/**` dan `scripts/**`, lewat `getSupabaseAdmin()`. **Tanpa fallback ke anon key.** ESLint melarang import `server-auth` dari luar `api/`; `server-only` memblokirnya dari bundle client.
5. Nama file/path dari user → `safeJoin` / `safeStoragePath` (`src/lib/security/safe-path.ts`). URL dari user yang di-`fetch` server → allowlist host.
6. Teks dari user ke HTML email → `escapeHtml`; header email → `stripCrlf`.
7. Client memanggil API internal yang butuh login lewat `authFetch`, bukan `fetch` biasa.
8. **Jangan pernah** membaca, mencetak, atau meng-commit isi `.env*` (diblokir di `.claude/settings.json`). Variabel baru → dokumentasikan di `.env.example`.

Aturan lengkap: [docs/SECURITY.md](docs/SECURITY.md).

## Aturan kode

- Tanpa `any` baru (pakai `unknown` + narrowing), tanpa `@ts-ignore` baru.
- Import pakai alias `@/…`. Antar fitur lewat `@/features/<x>` (index.ts); pengecualian: `@/features/<x>/server` dari Server Component.
- Validasi input API dengan `zod`. Error ke client: pesan umum (`NextResponse.json({ error }, { status })`); detail hanya di `console.error`.
- Teks UI lewat `t("key")`, ditambahkan ke **kedua** file `src/contexts/language/translations/{id,en}.ts`.
- Fungsi murni baru di `lib/` atau `service.ts` disertai `*.test.ts`.
- Penamaan: komponen `PascalCase.tsx`, hook `useX.ts`, primitive shadcn kebab-case. Format otomatis dengan Prettier.
- Tidak ada `console.log` berisi email/role/token, kode yang dikomentari, atau file `*.bak`.
- Standar lengkap: [docs/CODING_STANDARDS.md](docs/CODING_STANDARDS.md). Aturan per area: `.claude/rules/` (dimuat otomatis sesuai path).

## Git & deploy

- **Push ke `main` = deploy production otomatis** (`.gitlab-ci.yml` → rsync → PM2 reload). Selalu kerja di branch (`feat/…`, `fix/…`, `security/…`, `refactor/…`, `chore/…`). CI menjalankan lint, typecheck, dan test di setiap branch/MR; build & deploy hanya di `main`.
- Commit kecil, Conventional Commits. Detail: [docs/GIT_WORKFLOW.md](docs/GIT_WORKFLOW.md).
- Perubahan database = migrasi baru lewat `pnpm db:new <nama>` + test pgTAP, diuji di stack lokal (`pnpm db:reset && pnpm db:test`). Agen tidak pernah menerapkan ke server. Skill `/db-migration`, detail [docs/DATABASE.md](docs/DATABASE.md).
- Keputusan arsitektur dicatat sebagai ADR di [docs/adr/](docs/adr/). Arah ke depan: [docs/ROADMAP.md](docs/ROADMAP.md).

## Jebakan yang sudah diketahui

- Satu-satunya config Next: `next.config.js` (tetap `.js` karena pipeline deploy menyalinnya dengan nama itu). Error tipe sekarang menggagalkan build.
- `proxy.ts` (ex-middleware) **harus di `src/`** agar terdeteksi. Ia bukan lapisan otorisasi.
- Session Supabase ada di **cookie** (`@supabase/ssr`, [ADR 0007](docs/adr/0007-session-in-cookies.md)). Halaman dan Server Action mengenali user lewat `src/lib/auth/session.ts` (`requireViewer`, `requireOrganization`). Itu wajib dipanggil di setiap page/action, tidak cukup di layout. API `/api/*` tetap **hanya** menerima `Authorization: Bearer` (`authFetch`); jangan membuatnya menerima cookie (CSRF). `proxy.ts` me-refresh cookie, bukan otorisasi.
- Bahasa disimpan di cookie `ecert-language` (default `id`). Halaman `(site)` membacanya di server lewat `getT()`, sehingga dirender per request.
- `certificate_no` dan `check_number`: batch sequence RPC `allocate_certificate_seq_batch` sudah disiapkan di migrasi lokal `supabase/migrations/20261222010323_audit_scaling_rpcs.sql` (belum diterapkan ke server). Nomor sertifikat bisa mengandung `/` (rute `/verify/[...certificate_no]`).
- `public/sw.js` (service worker) tidak melewati bundler: setelah mengubahnya naikkan `VERSION` di dalamnya. Jangan pernah meng-cache HTML, `/api/*`, atau origin lain di sana ([docs/PWA.md](docs/PWA.md)).
- `.next/` menyimpan tipe lama setelah file dipindah; bila `tsc` mengeluh soal path lama, hapus `.next/`.
- Saat mematikan `next start` di background, matikan proses `next-server` (cek port dengan `ss -ltnp`), bukan hanya proses `pnpm` induknya.
