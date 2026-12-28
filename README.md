# Certify — Platform E-Certificate

Certify adalah aplikasi web multi-tenant untuk **membuat, mengelola, mengirim, dan memverifikasi sertifikat digital** (e-certificate). Organisasi mengunggah desain sertifikat, mengatur posisi teks/foto/QR di editor kanvas, menerbitkan ratusan sertifikat dari data penerima atau file Excel, mengirimkannya via email, dan menyediakan tautan verifikasi publik.

> Nama paket di `package.json`: `sertificate-project` · nama proses PM2 production: `Sertifikat` (staging: `Sertifikat-Dev`).

---

## Dokumentasi

| Dokumen | Isi |
|---|---|
| [CLAUDE.md](CLAUDE.md) | Ringkasan aturan untuk developer & AI assistant |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Setup, alur kerja, checklist PR/MR |
| [docs/README.md](docs/README.md) | Indeks lengkap seluruh dokumentasi |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Struktur folder, penempatan kode, aturan dependensi |
| [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) | Token warna, tipografi, komponen UI |
| [docs/CODING_STANDARDS.md](docs/CODING_STANDARDS.md) | Standar kode & Definition of Done |
| [docs/NEXTJS_BEST_PRACTICES.md](docs/NEXTJS_BEST_PRACTICES.md) | Server/Client Component, metadata, DAL (Next.js 16) |
| [docs/SECURITY.md](docs/SECURITY.md) | Kebijakan keamanan & klasifikasi endpoint |
| [docs/DATABASE.md](docs/DATABASE.md) | Migrasi Supabase CLI, RLS, pgTAP |
| [docs/CERTIFICATE_PDF.md](docs/CERTIFICATE_PDF.md) | Ekspor PDF vektor |
| [docs/CERTIFICATE_NUMBERING.md](docs/CERTIFICATE_NUMBERING.md) | Penomoran sertifikat & batch RPC |
| [docs/PWA.md](docs/PWA.md) | PWA, ikon, service worker, mode offline |
| [docs/TESTING.md](docs/TESTING.md) | Unit test (Vitest) & E2E (Playwright) |
| [docs/GIT_WORKFLOW.md](docs/GIT_WORKFLOW.md) | Branch, commit, MR, CI/CD, rollback |
| [docs/MCP.md](docs/MCP.md) | MCP Supabase self-host untuk AI agent |
| [scripts/README.md](scripts/README.md) | Peta script maintenance & migrasi data |
| [email-templates/supabase/README.md](email-templates/supabase/README.md) | Template email Supabase Auth (GoTrue) |

Aturan per area kode juga tersedia di `.claude/rules/` dan keputusan arsitektur di `docs/adr/`.

---

## Fitur Utama

- **Multi-tenant (organisasi):** satu akun dapat mengelola beberapa organisasi (`/org/[org]`) dengan peran `owner`, `manager`, dan `staff`, serta undangan anggota lewat `/invite/[token]`.
- **Template sertifikat:** upload desain (landscape/portrait), dukungan **dual template** (sertifikat depan + lembar nilai belakang), thumbnail WebP otomatis (`sharp`), status `draft`/`ready`.
- **Editor layout kanvas:** layer teks (font, warna, alignment, rich text, variabel `{name}`/`{score}`), foto/logo/tanda tangan dengan masker bentuk, dan QR code verifikasi. Posisi disimpan dalam persentase (`0`–`1`) pada `templates.layout_config` (JSONB).
- **Data penerima & import Excel:** CRUD penerima per organisasi plus import `xlsx` dengan *fuzzy matching* kolom ke variabel template.
- **Penerbitan sertifikat massal:** wizard penerbitan, render HTML Canvas di browser, upload PNG + preview WebP ke Supabase Storage, riwayat batch penerbitan (`/org/[org]/issuance`), dan edit/render ulang.
- **Distribusi:** kirim email lampiran via SMTP (`nodemailer`), ekspor PDF vektor (`pdf-lib` + `@pdf-lib/fontkit`), PDF raster cadangan (`jspdf`), PNG, dan ZIP.
- **Verifikasi & pencarian publik:** pencarian berdasarkan nama/nomor di `/search`, verifikasi publik di `/verify/[...certificate_no]`, dan tautan pendek `/c/[xid]`.
- **Autentikasi & profil:** session berbasis **cookie** (`@supabase/ssr`, [ADR 0007](docs/adr/0007-session-in-cookies.md)), login email+password atau **Google OAuth** (`signInWithGoogle`), edit profil & avatar di `/account` (`/org/[org]/account`).
- **Internasionalisasi & PWA:** bahasa Inggris/Indonesia (`DEFAULT_LANGUAGE = "en"`, baca cookie `ecert-language` lalu header `Accept-Language`), dark/light mode berbasis token, PWA dengan halaman offline ([docs/PWA.md](docs/PWA.md)).

---

## Tech Stack

| Bagian | Teknologi |
|---|---|
| Framework | **Next.js 16** (App Router, Turbopack), **React 19**, TypeScript strict |
| Styling / UI | Tailwind CSS 3, shadcn/ui (Radix UI), `lucide-react`, CSS motion |
| Backend / DB | **Supabase** (self-hosted): PostgreSQL 17, Auth (`@supabase/ssr`), Storage, RLS |
| Render & Ekspor | HTML Canvas, `qrcode`, `pdf-lib` + `@pdf-lib/fontkit`, `jspdf`, `xlsx` (SheetJS), `sharp` |
| Email | `nodemailer` (SMTP, opsi Ethereal di dev) |
| Validasi | `zod` |
| Kualitas kode | ESLint 9 (7 aturan React Compiler & strict TS = `"error"`, **0 error / 0 warning**), Prettier |
| Test | Vitest (**68 file, 456 test**), Playwright (E2E smoke), pgTAP (16 file SQL) |
| Runtime & PM | Node `>=24`, **pnpm `>=10`** (`pnpm@10.34.5`), PM2 cluster mode (`--keepAliveTimeout 65000`) |

---

## Daftar Rute Kanonik

Semua rute publik, autentikasi, dan aplikasi memakai satu root layout `src/app/(site)/layout.tsx` (`site.css`) dengan route group `(main)`, `(auth)`, dan `(app)`.

| Grup / Route | Akses | Fungsi |
|---|---|---|
| `/` | Publik | Landing page + kotak cek sertifikat |
| `/about`, `/faq` | Publik | Informasi & tanya jawab |
| `/search` | Publik | Pencarian sertifikat publik |
| `/verify/[...certificate_no]` | Publik | Halaman verifikasi sertifikat (mendukung nomor dengan `/`) |
| `/c/[xid]` → `/c/redirect/[id]` | Publik | Tautan pendek ke `/verify/...` |
| `/login`, `/register` | Publik | Masuk & daftar (email atau Google OAuth) |
| `/forgot-password`, `/reset-password` | Publik | Atur ulang kata sandi |
| `/auth/callback` | Publik | Callback OAuth Google & tautan email |
| `/invite/[token]` | Login | Terima undangan bergabung ke organisasi |
| `/dashboard`, `/dashboard/new` | Login | Daftar organisasi & buat organisasi baru |
| `/account` | Login | Akun & profil pengguna |
| `/my-certificates` | Login | Sertifikat milik pengguna |
| `/org/[org]` | Anggota org | Ringkasan organisasi |
| `/org/[org]/account` | Anggota org | Profil pengguna dalam konteks organisasi |
| `/org/[org]/billing` | Anggota org | Saldo kredit, top-up (Midtrans/PayPal), kode promo, riwayat transaksi & invoice PDF |
| `/org/[org]/certificates` | Anggota org | Kelola, ekspor, kirim, filter retensi, dan perpanjang 10 tahun sertifikat |
| `/org/[org]/issuance`, `/org/[org]/issuance/new` | Anggota org | Riwayat & penerbitan sertifikat baru |
| `/org/[org]/recipients` | Anggota org | Kelola data penerima |
| `/org/[org]/templates`, `/org/[org]/templates/new`, `/org/[org]/templates/[id]` | Anggota org | Kelola & editor layout template |
| `/org/[org]/team` | Anggota org | Anggota & undangan tim |
| `/org/[org]/settings` | Anggota org | Pengaturan organisasi |

Rute lama berbahasa Indonesia (`/cek`, `/masuk`, `/daftar`, `/lupa-sandi`, `/atur-ulang-sandi`, `/akun`, `/dashboard/baru`, `/org/:org/{akun,penerbitan,penerima,pengaturan,sertifikat,template,tim}`) dan alamat legacy (`/profile`, `/tenants`, `/templates`, `/templates/configure`, `/data`, `/members`, `/certificates`, `/certificate/*`, `/categories`) dialihkan permanen (301/308) lewat `redirects()` di [next.config.js](next.config.js).

---

## Daftar API Route (19 Aktif)

Semua ada di `src/app/api/` dan diautentikasi lewat `src/lib/auth/server-auth.ts` (`Authorization: Bearer`, **bukan** cookie — lihat [docs/SECURITY.md](docs/SECURITY.md)). Webhook memakai verifikasi signature gateway masing-masing.

| Endpoint | Method | Guard | Fungsi |
|---|---|---|---|
| `/api/auth/register` | `POST` | `PUBLIC` | Registrasi email+password (profil role `user` dibuat trigger DB) |
| `/api/billing/invoices/[invoiceNo]/pdf` | `GET` | `requireUser` + `checkTenantAccess` | Unduh invoice & receipt PDF A4 |
| `/api/billing/midtrans/cancel` | `POST` | `requireUser` + `checkTenantAccess` (`owner`) | Batalkan transaksi Midtrans Core API |
| `/api/billing/midtrans/verify` | `POST` | `requireUser` + `checkTenantAccess` (`owner`) | Sinkronisasi status pembayaran Midtrans |
| `/api/billing/paypal/capture` | `POST` | `requireUser` + `checkTenantAccess` (`owner`) | Capture pembayaran PayPal Orders v2 |
| `/api/billing/topup` | `POST` | `requireUser` + `checkTenantAccess` (`owner`) | Buat order top-up (Midtrans Core/Snap atau PayPal) |
| `/api/billing/topup/quote` | `POST` | `requireUser` + `checkTenantAccess` (`owner`) | Validasi kode promo top-up & bonus kredit |
| `/api/certificates/[certificateId]` | `PATCH`, `DELETE` | `requireUser` + `checkTenantAccess` (`owner`/`manager`) | Edit atau hapus sertifikat tenant |
| `/api/internal/retention-sweep` | `POST` | `internalOnly` | Sweep status retensi 10 tahun & notifikasi harian |
| `/api/notifications` | `GET`, `PATCH` | `requireUser` | Daftar notifikasi & tandai dibaca milik user sendiri |
| `/api/profile` | `GET`, `PATCH` | `requireUser` | Baca/ubah profil milik sendiri |
| `/api/regenerate-thumbnails` | `POST` | `internalOnly` | Regenerasi thumbnail semua template (`x-internal-secret`) |
| `/api/send-certificate` | `POST` | `requireUser` + `checkTenantAccess` | Kirim email lampiran sertifikat via SMTP |
| `/api/template-image` | `GET` | `PUBLIC` | Proxy gambar dari bucket `templates` |
| `/api/tenants/invites/accept` | `POST` | `requireUser` | Terima undangan organisasi |
| `/api/tenants/invites/send-email` | `POST` | `requireUser` + `checkTenantAccess` (`owner`/`manager`) | Kirim email undangan organisasi |
| `/api/upload-to-storage` | `POST` | `requireTenantAccess` | Upload aset sertifikat (PNG/WebP + magic bytes) ke bucket `certificates` |
| `/api/webhooks/midtrans` | `POST` | `PUBLIC` (SHA-512 signature) | Webhook idempotent Midtrans |
| `/api/webhooks/paypal` | `POST` | `PUBLIC` (PayPal verify API) | Webhook idempotent PayPal |

---

## Struktur Folder

Ringkasan singkat. Detail & aturan dependensi: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

```text
certify/
├── src/
│   ├── instrumentation.ts    # validasi env server saat startup (Node.js)
│   ├── proxy.ts              # refresh session cookie & redirect /c/{xid}
│   ├── app/
│   │   ├── (site)/           # satu root layout (site.css)
│   │   │   ├── (main)/       # halaman publik: /, about, faq, search, verify, c/redirect
│   │   │   ├── (auth)/       # login, register, forgot/reset password, auth/callback, invite
│   │   │   └── (app)/        # dashboard, account, my-certificates, org/[org]/*
│   │   └── api/              # 9 route handler aktif
│   ├── features/             # auth, profile, tenants, members, templates, certificates,
│   │                         #   search, verification, marketing, overview
│   │                         #   (server.ts, server-queries.ts, actions.ts / actions/*,
│   │                         #    storage.ts, generation/*, queries, mutations, hooks, components)
│   ├── components/           # site/, app/, ui/ (shadcn), shared/
│   ├── contexts/             # AuthContext.tsx (ramping), language/ (en default + Accept-Language)
│   ├── hooks/                # hook generik
│   └── lib/                  # api/, audit/, auth/, constants/, email/, env.ts, i18n/,
│                             #   render/, security/, supabase/, utils/
├── e2e/                      # Playwright smoke test
├── supabase/                 # migrations/ (16 file), seed.sql, tests/database/ (9 file pgTAP)
├── scripts/                  # dev/, admin/, storage/, migrations/, sql/ (scripts/README.md)
├── email-templates/supabase/ # template email GoTrue
├── docs/                     # dokumentasi & ADR
├── public/                   # aset statis, ikon PWA, sw.js, offline.html
├── next.config.js            # config Next.js & redirect permanen rute lama
├── ecosystem.config.js       # PM2 cluster mode (--keepAliveTimeout 65000)
└── .gitlab-ci.yml            # CI/CD: check (branch/MR), staging, main
```

---

## Database & Storage

Database memakai **Supabase self-hosted (PostgreSQL 17)** dengan skema sebagai kode di `supabase/migrations/` (**16 migrasi**; terbaru `20261222010323_audit_scaling_rpcs.sql` masih lokal / menunggu penerapan di server) dan **9 file test pgTAP** (`00_`–`08_`) di `supabase/tests/database/`.

- **Tabel utama:** `profiles`, `tenants`, `tenant_members`, `tenant_invites`, `members`, `templates`, `certificates`, `certificate_counters`, `certificate_render_data`.
- **Storage bucket:** `templates`, `certificates`, `profile`, `tenants`.
- **Keamanan:** batas akses = keanggotaan tenant lewat RLS + `GRANT` eksplisit. Helper RLS ada di schema `private`. Detail peran, kebijakan publik, dan alur migrasi: [docs/DATABASE.md](docs/DATABASE.md) & [docs/SECURITY.md](docs/SECURITY.md).
- **Konsep nomor & ID:** `certificate_no` (format `YYMMDD` + urut / manual), `check_number`, `xid` (tautan pendek `/c/{xid}`), `public_id` (akses publik `is_public`), dan parser variabel `{nama}` di [src/lib/utils/variable-parser.ts](src/lib/utils/variable-parser.ts). Detail penomoran: [docs/CERTIFICATE_NUMBERING.md](docs/CERTIFICATE_NUMBERING.md).

---

## Menjalankan di Lokal

### Prasyarat & Setup

- Node.js `>=24` (`nvm use` membaca `.nvmrc`) dan pnpm `>=10` (`corepack enable pnpm`).
- Project Supabase (atau Docker untuk stack lokal: `pnpm db:start`, login seed `owner@certify.local` / `certify-local-dev`).

```bash
pnpm install
cp .env.example .env.local   # isi nilainya; jangan pernah commit .env*
pnpm dev                     # http://localhost:3000 (Turbopack)
```

### Environment Variables

Validasi runtime dilakukan di [src/lib/env.ts](src/lib/env.ts) (dijalankan oleh [src/instrumentation.ts](src/instrumentation.ts) saat startup server Node.js, tanpa mencetak nilai rahasia). Daftar lengkap ada di [.env.example](.env.example).

| Variabel | Status di `env.ts` | Keterangan |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Wajib (error jika kosong/invalid) | URL http(s) project Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Wajib (error jika kosong) | Anon key (aman untuk browser) |
| `SUPABASE_SERVICE_ROLE_KEY` | Wajib (error jika kosong) | Service role key (**server-only**, rahasia) |
| `NEXT_PUBLIC_APP_URL` | Peringatan jika kosong (error jika URL invalid) | URL publik aplikasi (fallback default bila kosong) |
| `INTERNAL_API_SECRET` | Opsional (error jika diset `<32` karakter) | Secret untuk endpoint `INTERNAL` (`pnpm thumbnails:regenerate`) |
| `NEXT_PUBLIC_AUTH_REDIRECT_URL` | Opsional | URL callback OAuth (mis. `https://domain.com/auth/callback`) |
| `NEXT_PUBLIC_BASE_URL` | Opsional | Base URL alternatif |
| `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` | Opsional (peringatan jika kosong/parsial) | Kredensial SMTP pengiriman email |
| `SMTP_PORT`, `SMTP_SECURE`, `EMAIL_FROM` | Opsional (`SMTP_PORT` harus `1`–`65535` jika diset) | Port, TLS, dan alamat pengirim email |
| `ETHEREAL` | Opsional | `true` = gunakan inbox uji Ethereal (dev saja) |

---

## Script pnpm

Detail folder `scripts/`: [scripts/README.md](scripts/README.md).

| Perintah | Fungsi |
|---|---|
| `pnpm dev` / `build` / `start` | Dev server, build production, start server |
| `pnpm check` | `typecheck` + `lint` + `test` (sama dengan CI) |
| `pnpm typecheck` | `next typegen` + `tsc --noEmit` |
| `pnpm lint` | ESLint (0 error, 0 warning) |
| `pnpm test` / `test:watch` / `test:coverage` | Unit test Vitest (60 file, 424 test) |
| `pnpm test:e2e` | Playwright smoke test ([docs/TESTING.md](docs/TESTING.md)) |
| `pnpm format` / `format:check` | Prettier untuk `src/` dan `e2e/` |
| `pnpm find:unused` | Deteksi file `src/` tak terpakai |
| `pnpm pwa:icons` | Generate ikon PWA di `public/icons/` |
| `pnpm clean` | Hapus cache `.next` |
| `pnpm db:start` / `db:stop` / `db:status` | Supabase lokal (Docker) |
| `pnpm db:reset` · `db:test` · `db:lint` | Reset DB lokal · test pgTAP · lint SQL |
| `pnpm db:new <nama>` · `db:diff` | Buat migrasi baru · lihat selisih skema |
| `pnpm test:rls` | 18 pemeriksaan RLS hitam-kotak lewat REST |
| `pnpm user:role` · `user:status` · `user:list` | Kelola role & status akun di `profiles` |
| `pnpm check:storage` | Cek status penyimpanan sertifikat |
| `pnpm storage:cleanup-orphans` | Audit/hapus file yatim bucket `certificates` (default dry-run) |
| `pnpm storage:cleanup-all-orphans` | Audit/hapus file yatim seluruh bucket (default dry-run) |
| `pnpm thumbnails:regenerate` | Buat ulang thumbnail seluruh template |
| `pnpm migrate:storage` (`:dry`, `:all`) · `migrate:xid` (`:verify`) | Migrasi data sekali jalan ([scripts/README.md](scripts/README.md)) |

---

## Deployment (CI/CD)

Pipeline [.gitlab-ci.yml](.gitlab-ci.yml) berjalan di shell runner (tag `nodejs`, Node `>=24`, pnpm otomatis via `corepack` bila belum ada):

- **Branch & MR (dengan perubahan kode/config):** `install` → `lint`, `typecheck`, `test`.
- **Branch `staging`:** check + `build:staging` → `deploy:staging` (**manual**, `Sertifikat-Dev`, port `3001`) + notifikasi Telegram (`notify-success` / `notify-failure`).
- **Branch `main`:** check + `build:production` → `deploy:production` (**otomatis**, `Sertifikat`, port `3000`, `https://certify.web.id`) + notifikasi Telegram.

Server tidak menjalankan `install` atau `build`; runner mengirim hasil build via `rsync` lalu menjalankan `pm2 reload` memakai [ecosystem.config.js](ecosystem.config.js) (2 instance cluster mode, `--keepAliveTimeout 65000`, batas memori `1G`). Detail: [docs/GIT_WORKFLOW.md](docs/GIT_WORKFLOW.md).

> **Push ke `main` langsung deploy ke production.**

---

## Status Repo

- Total **625 commit** (terbaru `a548cbf`, 2026-12-22).
- Migrasi `20261222010323_audit_scaling_rpcs.sql` (termasuk RPC alokasi batch nomor sertifikat `allocate_certificate_seq_batch`) sudah ada di lokal beserta test pgTAP-nya dan menunggu penerapan ke server.
- Untuk arah pengembangan & backlog arsitektur, lihat [docs/ROADMAP.md](docs/ROADMAP.md) dan [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
