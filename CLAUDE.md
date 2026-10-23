# CLAUDE.md — Certify

Platform e-certificate: tenant (organisasi) mengunggah template, mengatur layout (teks/foto/QR) di editor kanvas, generate sertifikat massal dari data peserta/Excel, kirim via email, dan publik memverifikasi di `/cek/[nomor]`. Gambaran lengkap fitur: [README.md](README.md).

Stack: Next.js 16 (App Router, `src/`), React 19, TypeScript, Tailwind 3 + shadcn/ui, Supabase **self-hosted** (Postgres + Auth + Storage), nodemailer, PM2.

## Perintah

> Node tidak ada di PATH default mesin ini. Awali perintah dengan:
> `export PATH=$HOME/.nvm/versions/node/v24.22.1/bin:$PATH`

| Tujuan | Perintah |
|---|---|
| Dev server | `npm run dev` (http://localhost:3000) |
| Build production | `npm run build` — **wajib lolos sebelum commit** |
| Typecheck | `npx tsc --noEmit` (build mengabaikan error TS, jadi jalankan manual) |
| Lint | `npm run lint` |
| Audit dependency | `npm audit --omit=dev` |
| Kelola role user | `npm run whitelist:add -- <email> <role>` (lihat `scripts/add-admin-whitelist.js`) |

Belum ada test otomatis. Verifikasi = build + typecheck file yang diubah + uji manual/curl (lihat [docs/SECURITY.md](docs/SECURITY.md#cara-menguji)).

## Peta kode

- `src/app/` — **routing saja**. `page.tsx` tipis, logika ada di `src/features/`. `src/app/api/**/route.ts` = endpoint publik di internet.
- `src/features/<domain>/` — logika per domain: `types.ts`, `queries.ts`, `mutations.ts`, `service.ts`, `hooks/`, `components/`, `index.ts`.
- `src/components/ui/` — komponen shadcn murni (tanpa logika bisnis). `src/components/certificate/` — modal Quick/Wizard Generate.
- `src/lib/supabase/client.ts` — client browser (anon key). Sisa file di `src/lib/supabase/` sebagian besar re-export lama → jangan tambah kode baru di sana.
- `src/contexts/` — Auth, Language (id/en), Theme, Modal.
- `migrations/` — SQL manual, dijalankan user di Supabase. Skema dasar **tidak** ada di repo.
- `scripts/` — script maintenance Node (pakai service role key dari `.env.local`).

Detail & struktur target: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Aturan wajib (keamanan)

> Helper `src/lib/auth/server-auth.ts`, `src/lib/api/auth-fetch.ts`, dan `src/lib/security/*` dibuat di **Fase 3** [rencana keamanan](docs/SECURITY_REMEDIATION_PLAN.md). Jika file belum ada, kerjakan Fase 3 dulu. Jangan membuat versi sendiri.

1. **Setiap `route.ts` wajib cek auth di baris pertama handler** memakai helper dari `src/lib/auth/server-auth.ts` (`requireUser` / `requireRole` / `requireTenantAccess` / `internalOnly`). Route publik harus diberi komentar `// PUBLIC: <alasan>`.
2. **Identitas selalu dari token, bukan dari body/query.** Jangan pernah memakai `email`, `user_id`, `role`, `tenant_id` milik "diri sendiri" yang dikirim client.
3. **Batas keamanan = keanggotaan tenant**, bukan role global. Role global `owner` bisa didapat gratis lewat demo subscription.
4. `SUPABASE_SERVICE_ROLE_KEY` hanya boleh dipakai di `src/app/api/**` dan `scripts/**`, melalui `getSupabaseAdmin()`. **Tidak boleh ada fallback ke anon key.**
5. Nama file/path dari user → wajib lewat `safeJoin` / `safeStoragePath` (`src/lib/security/safe-path.ts`). URL dari user yang akan di-`fetch` server → wajib allowlist host.
6. Teks dari user yang masuk ke HTML (email) → `escapeHtml`. Header email → `stripCrlf`.
7. Client memanggil API internal yang butuh login lewat `authFetch` (`src/lib/api/auth-fetch.ts`), bukan `fetch` biasa.
8. **Jangan pernah** membaca, mencetak, atau meng-commit isi `.env*`. Tambah variabel baru → dokumentasikan di `env.example.txt`.

Rencana perbaikan keamanan yang sedang berjalan: [docs/SECURITY_REMEDIATION_PLAN.md](docs/SECURITY_REMEDIATION_PLAN.md). Aturan lengkap: [docs/SECURITY.md](docs/SECURITY.md).

## Aturan kode

- TypeScript strict-friendly: tanpa `any` baru (pakai `unknown` + narrowing), tanpa `@ts-ignore` baru.
- Import pakai alias `@/…`. Antar fitur hanya lewat `@/features/<x>` (index.ts), bukan file internalnya.
- Validasi input API dengan `zod` (sudah terpasang). Respons error: `NextResponse.json({ error: "<pesan umum>" }, { status })`; detail error cukup di `console.error` server — jangan kirim `error.message` dari DB ke client.
- Teks UI wajib lewat `t("key")` dan ditambahkan ke **kedua** file `src/contexts/language-context/translations/{id,en}.ts`.
- Jangan tambah `console.log` yang berisi email/role/token. Log debug dihapus sebelum commit.
- Ikuti gaya file sekitar. Standar lengkap: [docs/CODING_STANDARDS.md](docs/CODING_STANDARDS.md).

## Git & deploy

- **Push ke `main` = deploy production otomatis** (`.gitlab-ci.yml` → rsync ke server → `pm2 startOrReload`). Selalu kerja di branch: `feat/…`, `fix/…`, `security/…`, `chore/…`, `refactor/…`.
- Commit kecil, satu tujuan, format Conventional Commits (`fix(api): …`). Detail: [docs/GIT_WORKFLOW.md](docs/GIT_WORKFLOW.md).
- Perubahan database = file baru `migrations/NNN_deskripsi.sql` + bagian rollback. Lihat [docs/DATABASE.md](docs/DATABASE.md).

## Jebakan yang sudah diketahui

- Config Next yang aktif hanya `next.config.js`. `next.config.ts` dan `next.config.turbopack.ts` **tidak dipakai** (dijadwalkan dihapus).
- `next.config.js` memakai `typescript.ignoreBuildErrors: true` → build hijau ≠ bebas error tipe.
- Session Supabase ada di `localStorage`, bukan cookie → server components/proxy tidak tahu siapa user. Auth server hanya lewat header `Authorization: Bearer`.
- `certificate_no` (`YYMMDD` + 3 digit, maks 999/hari) dan `check_number` dihitung di client → rawan bentrok bila generate bersamaan.
- Banyak file tidak terpakai (±37 file). Sebelum memakai util/komponen lama, cek [docs/CLEANUP_PLAN.md](docs/CLEANUP_PLAN.md) — mungkin akan dihapus.
- `@tanstack/react-query` terpasang tapi tidak dipakai; data fetching memakai hook custom + Supabase client.
