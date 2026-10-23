# CLAUDE.md — Certify

Platform e-certificate: tenant (organisasi) mengunggah template, mengatur layout (teks/foto/QR) di editor kanvas, generate sertifikat massal dari data peserta/Excel, kirim via email, dan publik memverifikasi di `/cek/[nomor]`. Gambaran fitur: [README.md](README.md). Onboarding anggota baru: [CONTRIBUTING.md](CONTRIBUTING.md).

Stack: Next.js 16 (App Router, `src/`), React 19, TypeScript, Tailwind 3 + shadcn/ui, Supabase **self-hosted** (Postgres + Auth + Storage), nodemailer, PM2.

## Perintah

> Node tidak ada di PATH default mesin ini. Awali perintah dengan:
> `export PATH=$HOME/.nvm/versions/node/v24.22.1/bin:$PATH`

| Tujuan | Perintah |
|---|---|
| Dev server | `npm run dev` (http://localhost:3000) |
| Build production | `npm run build` — **wajib lolos sebelum commit** |
| Typecheck | `npm run typecheck` (build mengabaikan error TS, jadi jalankan ini) |
| Lint | `npm run lint` (0 error; 86 warning lama adalah backlog) |
| Format | `npm run format` / `npm run format:check` |
| File tak terpakai | `npm run find:unused` |
| Audit dependency | `npm audit --omit=dev` |
| Kelola role user | `npm run whitelist:add -- <email> <role>` (lihat [scripts/README.md](scripts/README.md)) |

Belum ada test otomatis. Verifikasi = typecheck + lint + build + uji manual/curl (lihat [docs/SECURITY.md](docs/SECURITY.md#4-cara-menguji)).

## Peta kode

- `src/app/` — **routing saja**. `(public)/` tanpa login, `(dashboard)/` butuh login; `api/**/route.ts` = endpoint publik di internet. `page.tsx` tipis.
- `src/features/<domain>/` — logika per domain: `types.ts`, `queries.ts`, `mutations.ts`, `service.ts`, `hooks/`, `components/`, `index.ts`. Domain: auth, profile, tenants, members, templates, certificates, search, verification.
- `src/components/` — `ui/` (shadcn), `layout/` (header, sidebar), `shared/` (generik). Tanpa logika bisnis.
- `src/lib/` — `auth/server-auth.ts` (guard API), `api/auth-fetch.ts`, `security/`, `supabase/client.ts` (satu-satunya client browser), `render/`, `utils/`.
- `src/contexts/` — Auth, Theme, Modal, language (id/en). `src/hooks/` — hook generik. `src/proxy.ts` — redirect `/c/{xid}`.
- `migrations/` — SQL skema, dijalankan manual di Supabase. `scripts/` — alat Node (admin, storage, migrations, dev, sql).

**Mau menaruh kode baru?** Tabel lengkap: [docs/ARCHITECTURE.md §3](docs/ARCHITECTURE.md#3-mau-menaruh-kode-baru-lihat-tabel-ini). Dependensi antar lapisan dijaga ESLint (`no-restricted-imports`).

## Aturan wajib (keamanan)

1. **Setiap `route.ts` wajib cek auth di awal handler** memakai helper `src/lib/auth/server-auth.ts` (`requireUser` / `requireRole` / `requireTenantAccess` / `checkTenantAccess` / `internalOnly`). Route publik diberi komentar `// PUBLIC: <alasan>`.
2. **Identitas selalu dari token, bukan dari body/query.** Jangan memakai `email`, `user_id`, `role`, `tenant_id` milik "diri sendiri" yang dikirim client.
3. **Batas keamanan = keanggotaan tenant**, bukan role global. Role global `owner` bisa didapat gratis lewat demo subscription.
4. `SUPABASE_SERVICE_ROLE_KEY` hanya di `src/app/api/**` dan `scripts/**`, lewat `getSupabaseAdmin()`. **Tanpa fallback ke anon key.** ESLint melarang import `server-auth` dari luar `api/`.
5. Nama file/path dari user → `safeJoin` / `safeStoragePath` (`src/lib/security/safe-path.ts`). URL dari user yang di-`fetch` server → allowlist host.
6. Teks dari user ke HTML email → `escapeHtml`; header email → `stripCrlf`.
7. Client memanggil API internal yang butuh login lewat `authFetch`, bukan `fetch` biasa.
8. **Jangan pernah** membaca, mencetak, atau meng-commit isi `.env*`. Variabel baru → dokumentasikan di `.env.example`.

Aturan lengkap: [docs/SECURITY.md](docs/SECURITY.md). Status perbaikan: [docs/SECURITY_REMEDIATION_PLAN.md](docs/SECURITY_REMEDIATION_PLAN.md).

## Aturan kode

- Tanpa `any` baru (pakai `unknown` + narrowing), tanpa `@ts-ignore` baru.
- Import pakai alias `@/…`. Antar fitur lewat `@/features/<x>` (index.ts).
- Validasi input API dengan `zod`. Error ke client: pesan umum (`NextResponse.json({ error }, { status })`); detail hanya di `console.error`.
- Teks UI lewat `t("key")`, ditambahkan ke **kedua** file `src/contexts/language/translations/{id,en}.ts`.
- Penamaan: komponen `PascalCase.tsx`, hook `useX.ts`, primitive shadcn kebab-case. Format otomatis dengan Prettier.
- Tidak ada `console.log` berisi email/role/token, kode yang dikomentari, atau file `*.bak`.
- Standar lengkap: [docs/CODING_STANDARDS.md](docs/CODING_STANDARDS.md).

## Git & deploy

- **Push ke `main` = deploy production otomatis** (`.gitlab-ci.yml` → rsync → `pm2 startOrReload`). Selalu kerja di branch (`feat/…`, `fix/…`, `security/…`, `refactor/…`, `chore/…`).
- Commit kecil, Conventional Commits. Detail: [docs/GIT_WORKFLOW.md](docs/GIT_WORKFLOW.md).
- Perubahan database = file baru `migrations/NNN_deskripsi.sql` + bagian rollback. Detail: [docs/DATABASE.md](docs/DATABASE.md).

## Jebakan yang sudah diketahui

- Satu-satunya config Next: `next.config.js`. Ia memakai `typescript.ignoreBuildErrors: true` → build hijau ≠ bebas error tipe; selalu jalankan `npm run typecheck`.
- `proxy.ts` (ex-middleware) **harus di `src/`** agar terdeteksi. Ia bukan lapisan otorisasi.
- Session Supabase ada di `localStorage`, bukan cookie → server tidak tahu siapa user. Auth server hanya lewat `Authorization: Bearer`.
- `certificate_no` dan `check_number` dihitung di client → rawan bentrok bila generate bersamaan.
- `public/sw.js` (service worker) tidak melewati bundler: setelah mengubahnya naikkan `VERSION` di dalamnya. Jangan pernah meng-cache HTML, `/api/*`, atau origin lain di sana ([docs/PWA.md](docs/PWA.md)).
- `.next/` menyimpan tipe lama setelah file dipindah; bila `tsc` mengeluh soal path lama, hapus `.next/`.
- Hutang struktur yang diketahui (file besar, warning lint, thumbnail masih lokal): [docs/ARCHITECTURE.md §7](docs/ARCHITECTURE.md#7-hutang-struktur-yang-diketahui).
