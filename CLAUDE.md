# CLAUDE.md — Certivo

Platform e-certificate multi-tenant: organisasi mengunggah template, mengatur layout (teks/foto/QR) di editor kanvas, menerbitkan sertifikat massal dari data penerima/Excel, mengirim via email, dan publik memverifikasi di `/verify/[...certificate_no]`. Gambaran fitur: [README.md](README.md). Onboarding: [CONTRIBUTING.md](CONTRIBUTING.md). Indeks dokumentasi: [docs/README.md](docs/README.md).

Stack: Next.js 16 (App Router, `src/`, Turbopack), React 19, TypeScript strict, Tailwind 3 + shadcn/ui, Supabase **self-hosted** (Postgres + Auth + Storage), nodemailer, PM2. Test: Vitest (68 file, 456 test) + Playwright + pgTAP. Package manager: **pnpm `>=10`** saja.

@AGENTS.md

> Blok di AGENTS.md ditulis ulang oleh `next dev`. Intinya: API Next.js 16 berbeda dari data latih. **Sebelum menulis kode Next.js, baca bagian terkait di `node_modules/next/dist/docs/`** (versi persis yang terpasang). Pedoman proyek: [docs/NEXTJS_BEST_PRACTICES.md](docs/NEXTJS_BEST_PRACTICES.md).

## Perintah

> Pastikan **Node `>=24`** ada di `PATH` (mis. lewat `nvm use` atau menambahkan direktori bin Node 24 nvm ke `PATH`).
>
> Pakai **pnpm**, bukan `npm`/`npx`/`yarn` (`pnpm add`, `pnpm exec`, `pnpm dlx`). Lockfile satu-satunya: `pnpm-lock.yaml`. Setting pnpm ada di `pnpm-workspace.yaml`, config Prettier di `package.json`. Jangan menambah file/folder baru di root tanpa alasan ([docs/ARCHITECTURE.md §2](docs/ARCHITECTURE.md#2-struktur-sekarang)).

| Tujuan             | Perintah                                                                                                         |
| ------------------ | ---------------------------------------------------------------------------------------------------------------- |
| Dev server         | `pnpm dev` (http://localhost:3000)                                                                               |
| Pemeriksaan cepat  | `pnpm check` = typecheck + lint + test                                                                           |
| Typecheck          | `pnpm typecheck` (`next typegen` + `tsc`; tipe rute ikut dicek)                                                  |
| Lint               | `pnpm lint` (**0 error, 0 warning**; semua 7 aturan React Compiler & strict TS di `eslint.config.mjs` = `"error"`) |
| Unit test          | `pnpm test` / `pnpm test:watch` / `pnpm test:coverage` (68 file, 456 test)                                       |
| E2E smoke          | `pnpm test:e2e` (lihat [docs/TESTING.md](docs/TESTING.md))                                                       |
| Build production   | `pnpm build` — **wajib lolos sebelum commit**                                                                    |
| Format             | `pnpm format` / `pnpm format:check`                                                                              |
| File tak terpakai  | `pnpm find:unused`                                                                                               |
| Ikon PWA           | `pnpm pwa:icons`                                                                                                 |
| Audit dependency   | `pnpm audit --prod`                                                                                              |
| Kelola role user   | `pnpm user:role <email> <role>` ([scripts/README.md](scripts/README.md))                                         |
| DB lokal (Docker)  | `pnpm db:start` / `db:status` / `db:stop`; seed login `owner@certivo.local` / `certivo-local-dev`                |
| Migrasi baru       | `pnpm db:new <nama> < /dev/null` lalu `pnpm db:reset && pnpm db:test && pnpm db:lint`                            |
| Uji RLS lewat REST | `pnpm test:rls` (18 pemeriksaan; perintah di header skripnya)                                                    |

## Peta kode

- `src/app/` — **routing saja**, dengan **satu** root layout `src/app/(site)/layout.tsx` (`site.css`):
  - `(site)/(main)/` = halaman publik dengan header + footer (`/`, `/about`, `/faq`, `/search`, `/verify/[...certificate_no]`, `/c/redirect/[id]`).
  - `(site)/(auth)/` = `/login`, `/register`, `/forgot-password`, `/reset-password`, `/auth/callback`, `/invite/[token]`.
  - `(site)/(app)/` = dashboard di balik login: `/dashboard`, `/dashboard/new`, `/account`, `/my-certificates`, `/org/[org]/{account,billing,certificates,issuance,issuance/new,recipients,settings,team,templates,templates/new,templates/[id]}` (shell di `components/app/`).
  - `api/**/route.ts` = **19 route handler aktif** (`auth/register`, `billing/invoices/[invoiceNo]/pdf`, `billing/midtrans/{cancel,verify}`, `billing/paypal/capture`, `billing/topup`, `billing/topup/quote`, `certificates/[certificateId]`, `internal/retention-sweep`, `notifications`, `profile`, `regenerate-thumbnails`, `send-certificate`, `template-image`, `tenants/invites/accept`, `tenants/invites/send-email`, `upload-to-storage`, `webhooks/{midtrans,paypal}`).
  - Rute lama berbahasa Indonesia & legacy diarahkan permanen lewat `redirects()` di `next.config.js`.
  - File konvensi: `global-not-found.tsx`, `global-error.tsx`, `not-found.tsx`/`error.tsx` per grup, `robots.ts`, `sitemap.ts`, `manifest.ts`, `(site)/opengraph-image.tsx`.
- `src/features/<domain>/` — domain: `auth`, `billing`, `profile`, `tenants`, `members`, `templates`, `certificates`, `search`, `verification`, `marketing`, `overview`. Konvensi file: `types.ts`, `queries.ts`, `mutations.ts` (client, anon + RLS), `server.ts` (**server-only** DAL), `server-queries.ts`, `actions.ts` / `actions/*` (Server Actions), `service.ts`, `storage.ts`, `generation/*`, `hooks/`, `components/`, `index.ts`.
- `src/components/` — `site/` (shell publik, `buttonStyles`, `inputStyles`, `SegmentErrorView`, toggle), `app/` (shell dashboard, `NotificationBell`), `ui/` (shadcn), `shared/` (generik). Tanpa logika bisnis.
- `src/lib/` — `api/`, `audit/`, `auth/` (`server-auth.ts`, `session.ts`, `session-types.ts`, `permissions.ts`), `billing/` (Midtrans Core/Snap, PayPal, invoice PDF, promo, retensi), `constants/`, `email/`, `env.ts`, `i18n/`, `render/`, `security/` (`safe-path`, `html`, `magic-bytes`, `rate-limit`), `supabase/` (`client.ts`, `server.ts`, `legacy-session.ts`, `storage-paths.ts`, `storage-cleanup.ts`), `utils/`.
- `src/instrumentation.ts` — menjalankan validasi env (`src/lib/env.ts`) saat startup server Node.js.
- `src/contexts/` — `AuthContext.tsx` (ramping: `{ initialized, isAuthenticated, signIn, signInWithOAuth, signOut }`), `language/` (`DEFAULT_LANGUAGE = "en"` di `config.ts`; `getLanguage()`/`getT()` di `server.ts` membaca cookie `ecert-language` lalu `Accept-Language`).
- `src/hooks/` — hook generik. `src/proxy.ts` — refresh session cookie & redirect `/c/{xid}`.
- `e2e/` — Playwright. Unit test di samping file: `*.test.ts`.
- `supabase/` — `migrations/` (24 file; terbaru `20261228040000_m5_retention_and_notifications.sql`), `seed.sql`, `tests/database/` (16 file pgTAP `00_`–`15_`), `config.jsonc`. `scripts/` — alat Node (`scripts/README.md`).

**Mau menaruh kode baru?** [docs/ARCHITECTURE.md §3](docs/ARCHITECTURE.md#3-mau-menaruh-kode-baru-lihat-tabel-ini). Batas lapisan dijaga ESLint (`no-restricted-imports`).

## Aturan UI & Design System

Ikuti [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md).

- **Dilarang:**
  - CSS global dengan `!important`, selector atribut (`[class*=…]`), atau aturan untuk tag (`header`, `*`);
  - mengubah `html { font-size }`;
  - `document.title`;
  - fetch data halaman di `useEffect`;
  - `"use client"` di `page.tsx` atau `layout.tsx`;
  - trik `mounted` / `safeT(key, fallback)`;
  - warna mentah Tailwind (`bg-gray-800`, `text-blue-500`, `dark:bg-…`) alih-alih token;
  - menambahkan animasi berat (gunakan CSS motion, tanpa library animasi tambahan);
  - komponen lebih dari 300 baris.
- **Wajib:**
  - Server Component default; island client sekecil mungkin dan diberi nama jelas;
  - warna, font, radius hanya dari token ([DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md)), mode gelap lewat token bukan `dark:` per elemen;
  - teks lewat `getT()` (server) atau `useLanguage().t` (client) dengan key bertipe di **kedua** file terjemahan (`id.ts` & `en.ts`);
  - satu section = satu file; data berulang di `content.ts`, bukan di JSX;
  - aksesibilitas: HTML semantik, fokus keyboard terlihat, `prefers-reduced-motion`, kontras AA;
  - tidak ada angka, logo pelanggan, atau testimoni karangan.

## Server vs Client (Next.js 16)

1. **Server Component adalah default.** `"use client"` hanya di _client island_ yang butuh state/efek/event. Pola: `page.tsx` server → ambil data → render `<XxxView data={...} />` client.
2. **Data di server lewat DAL**: `features/<domain>/server.ts` (atau `server-queries.ts`) dengan `import "server-only"` dan `cache()` dari React. Jangan di-export dari `index.ts`. Client publik di server: `createPublicServerClient()` (anon, tunduk RLS).
3. `params`, `searchParams`, `cookies()`, `headers()` adalah **Promise**: selalu `await`. Ketik halaman dengan `PageProps<"/rute/[param]">`.
4. Judul & SEO lewat `metadata` / `generateMetadata`, **bukan** `document.title`. Halaman berisi data orang (`/verify/[...certificate_no]`) diberi `robots: { index: false }`.
5. 404 dengan `notFound()`, redirect dengan `redirect()`. Jangan pasang `loading.tsx` di rute yang harus mengembalikan status 404 asli (streaming selalu mulai dengan 200).
6. Rute bertipe (`typedRoutes`): `href` berupa string literal rute yang ada; string dinamis yang sudah divalidasi boleh `as Route`.

## Aturan wajib (keamanan)

1. **Setiap `route.ts` wajib cek auth di awal handler** memakai helper `src/lib/auth/server-auth.ts` (`requireUser` / `requireRole` / `requireTenantAccess` / `checkTenantAccess` / `internalOnly`). Route publik diberi komentar `// PUBLIC: <alasan>`. **Setiap Server Action** (`actions.ts` / `actions/*`) wajib cek auth sendiri memakai `src/lib/auth/session.ts` (`requireViewer` / `requireOrganization`).
2. **Identitas selalu dari token/session, bukan dari body/query.** Jangan memakai `email`, `user_id`, `role`, `tenant_id` milik "diri sendiri" yang dikirim client.
3. **Batas keamanan = keanggotaan tenant**, bukan role global. Role global dikelola hanya lewat `pnpm user:role` (service role).
4. `SUPABASE_SERVICE_ROLE_KEY` hanya di `src/app/api/**` dan `scripts/**`, lewat `getSupabaseAdmin()`. **Tanpa fallback ke anon key.** ESLint melarang import `server-auth` dari luar `api/`; `server-only` memblokirnya dari bundle client.
5. Nama file/path dari user → `safeJoin` / `safeStoragePath` (`src/lib/security/safe-path.ts`). URL dari user yang di-`fetch` server → allowlist host.
6. Teks dari user ke HTML email → `escapeHtml`; header email → `stripCrlf`.
7. Client memanggil API internal yang butuh login lewat `authFetch`, bukan `fetch` biasa.
8. Login OAuth hanya mendukung **Google OAuth** (`signInWithGoogle`).
9. **Jangan pernah** membaca, mencetak, atau meng-commit isi `.env*` (diblokir di `.claude/settings.json`). Variabel baru → dokumentasikan di `.env.example` dan validasi di `src/lib/env.ts`.

Aturan lengkap: [docs/SECURITY.md](docs/SECURITY.md).

## Aturan kode

- Tanpa `any` baru (`@typescript-eslint/no-explicit-any: "error"`), tanpa `@typescript-eslint/no-empty-object-type`, tanpa `@ts-ignore` baru. Semua aturan React Compiler di `eslint.config.mjs` wajib `"error"` (`set-state-in-effect`, `refs`, `preserve-manual-memoization`, `static-components`, `immutability`).
- Import pakai alias `@/…`. Antar fitur lewat `@/features/<domain>` (`index.ts`); pengecualian: `@/features/<domain>/server` dari Server Component atau modul server. File `server.ts`, `server-queries.ts`, `actions.ts`, `actions/*.ts` boleh mengimpor `lib/supabase/server`, tetapi tidak pernah `lib/auth/server-auth`.
- Validasi input API/Server Action dengan `zod`. Error ke client: pesan umum (`NextResponse.json({ error }, { status })`); detail hanya di `console.error`.
- Teks UI lewat `t("key")`, ditambahkan ke **kedua** file `src/contexts/language/translations/{id,en}.ts`.
- Fungsi murni baru di `lib/` atau `service.ts` disertai `*.test.ts`.
- Penamaan: komponen `PascalCase.tsx`, hook `useX.ts`, primitive shadcn kebab-case. Format otomatis dengan Prettier.
- Tidak ada `console.log` berisi email/role/token, kode yang dikomentari, atau file `*.bak`.
- Standar lengkap: [docs/CODING_STANDARDS.md](docs/CODING_STANDARDS.md). Aturan per area: `.claude/rules/` (dimuat otomatis sesuai path).

## Git & deploy

- **Push ke `main` = deploy production otomatis** (`Certivo`, port `3000`, `https://certivo.cloud`).
- **Push ke `dev` = deploy development otomatis** (`Certivo-Dev`, port `3002`, `https://certivo.my.id`).
- **Push ke `sertifikat` = deploy `Sertifikat` otomatis** (port `3001`, `https://sertifikat.ubig.co.id`).
- Detail pipeline Docker CI/CD: [docs/CI_DEPLOY.md](docs/CI_DEPLOY.md).
- `notify-success` / `notify-failure` mengirim notifikasi Telegram bila variabel CI tersedia.
- Selalu kerja di branch (`feat/…`, `fix/…`, `security/…`, `refactor/…`, `chore/…`). CI menjalankan `lint`, `typecheck`, dan `test` di branch/MR saat file kode/config berubah.
- Commit kecil, Conventional Commits. Detail: [docs/GIT_WORKFLOW.md](docs/GIT_WORKFLOW.md).
- Perubahan database = migrasi baru lewat `pnpm db:new <nama>` + test pgTAP, diuji di stack lokal (`pnpm db:reset && pnpm db:test`). Agen tidak pernah menerapkan migrasi ke server. Detail: [docs/DATABASE.md](docs/DATABASE.md).
- Keputusan arsitektur dicatat sebagai ADR di [docs/adr/](docs/adr/). Arah ke depan: [docs/ROADMAP.md](docs/ROADMAP.md).

## Jebakan yang sudah diketahui

- Satu-satunya config Next: `next.config.js` (tetap `.js` karena pipeline deploy menyalinnya dengan nama itu). Error tipe menggagalkan build.
- `proxy.ts` (ex-middleware) **harus di `src/`** agar terdeteksi. Ia bukan lapisan otorisasi.
- Session Supabase ada di **cookie** (`@supabase/ssr`, [ADR 0007](docs/adr/0007-session-in-cookies.md)). Halaman dan Server Action mengenali user lewat `src/lib/auth/session.ts` (`requireViewer`, `requireOrganization`) — wajib dipanggil di setiap page/action, tidak cukup di layout. API `/api/*` tetap **hanya** menerima `Authorization: Bearer` (`authFetch`); jangan membuatnya menerima cookie (CSRF). `proxy.ts` me-refresh cookie, bukan otorisasi.
- Bahasa default adalah **Inggris (`en`)**: `getLanguage()` memeriksa cookie `ecert-language`, lalu header `Accept-Language`, lalu fallback ke `DEFAULT_LANGUAGE = "en"`. Halaman `(site)` membacanya di server lewat `getT()`, sehingga dirender per request.
- `certificate_no` dan `check_number`: batch sequence RPC `allocate_certificate_seq_batch` sudah disiapkan di migrasi lokal `supabase/migrations/20261222010323_audit_scaling_rpcs.sql` (belum diterapkan ke server). Nomor sertifikat bisa mengandung `/` (rute `/verify/[...certificate_no]`).
- `public/sw.js` (service worker) tidak melewati bundler: setelah mengubahnya naikkan `VERSION` di dalamnya. Jangan pernah meng-cache HTML, `/api/*`, atau origin lain di sana ([docs/PWA.md](docs/PWA.md)).
- `.next/` menyimpan tipe lama setelah file dipindah; bila `tsc` mengeluh soal path lama, hapus `.next/`.
- Saat mematikan `next start` di background, matikan proses `next-server` (cek port dengan `ss -ltnp`), bukan hanya proses `pnpm` induknya.
