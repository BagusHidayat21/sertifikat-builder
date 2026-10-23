# Certify — Platform E-Certificate

Certify adalah aplikasi web untuk **membuat, mengelola, mengirim, dan memverifikasi sertifikat digital** (e-certificate). Organisasi bisa mengunggah desain sertifikat, mengatur posisi teks/foto/QR di atasnya, lalu meng-generate ratusan sertifikat sekaligus dari data peserta atau file Excel. Setiap sertifikat punya link verifikasi publik, jadi siapa pun bisa mengecek keasliannya.

Kegunaan yang disebut di aplikasinya sendiri: sertifikat pelatihan, magang, MoU, dan kunjungan industri.

> Nama paket di `package.json` adalah `sertificate-project`, dan nama proses PM2-nya `Sertifikat`. Ketiganya merujuk ke aplikasi yang sama.

---

## Dokumentasi Pengembang

| Dokumen | Isi |
|---|---|
| [CLAUDE.md](CLAUDE.md) | Ringkasan aturan untuk developer & AI assistant (baca pertama) |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Panduan anggota tim baru: setup, alur kerja, checklist PR |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Struktur folder, "taruh kode di mana?", aturan dependensi, hutang teknis |
| [docs/CODING_STANDARDS.md](docs/CODING_STANDARDS.md) | Standar kode & Definition of Done |
| [docs/SECURITY.md](docs/SECURITY.md) | Kebijakan keamanan & cara menguji |
| [docs/SECURITY_REMEDIATION_PLAN.md](docs/SECURITY_REMEDIATION_PLAN.md) | Rencana & status perbaikan kerentanan |
| [docs/CLEANUP_PLAN.md](docs/CLEANUP_PLAN.md) | Riwayat pembersihan kode mati & keputusan yang masih terbuka |
| [scripts/README.md](scripts/README.md) | Peta script maintenance |
| [docs/DATABASE.md](docs/DATABASE.md) | Migrasi, RLS, riwayat penerapan |
| [docs/GIT_WORKFLOW.md](docs/GIT_WORKFLOW.md) | Branch, commit, MR, deploy, rollback |
| `.claude/rules/` | Aturan per area kode (API routes, Supabase, komponen React, scripts) |

## Daftar Isi

1. [Gambaran Singkat](#gambaran-singkat)
2. [Fitur Utama](#fitur-utama)
3. [Tech Stack](#tech-stack)
4. [Peran Pengguna & Hak Akses](#peran-pengguna--hak-akses)
5. [Alur Kerja Utama](#alur-kerja-utama)
6. [Daftar Halaman](#daftar-halaman)
7. [Daftar API Route](#daftar-api-route)
8. [Struktur Folder](#struktur-folder)
9. [Database & Storage](#database--storage)
10. [Konsep Penting](#konsep-penting)
11. [Menjalankan di Lokal](#menjalankan-di-lokal)
12. [Script npm](#script-npm)
13. [Deployment](#deployment)
14. [Status & Catatan](#status--catatan)

---

## Gambaran Singkat

```mermaid
flowchart LR
    A[Admin / Staff] -->|1. Upload desain| T[Template]
    A -->|2. Atur layout teks, foto, QR| T
    A -->|3. Input peserta / upload Excel| D[Data Peserta]
    T --> G[Generate Sertifikat]
    D --> G
    G -->|PNG + thumbnail WebP| S[(Supabase Storage)]
    G -->|record| DB[(Supabase DB)]
    G -->|4. Kirim email| P[Peserta]
    P -->|Scan QR / buka link| V["Halaman verifikasi publik /cek/..."]
    Publik[Siapa saja] -->|Cari nama / nomor| V
```

Secara garis besar aplikasi ini punya dua sisi:

| Sisi | Siapa | Apa yang dilakukan |
|---|---|---|
| **Publik** | Siapa saja, tanpa login | Mencari sertifikat berdasarkan nama atau nomor, membuka halaman verifikasi, mengunduh PDF/PNG |
| **Internal (dashboard)** | Owner / Manager / Staff | Mengelola tenant (organisasi), template, data peserta, generate & kirim sertifikat |

---

## Fitur Utama

### 1. Multi-tenant (organisasi)
- Satu akun bisa membuat beberapa **tenant**: perusahaan, lembaga, atau unit. Setiap tenant punya template, peserta, dan sertifikatnya sendiri.
- Anggota diundang ke tenant lewat **link undangan** (`/invite/[token]`).
- Peran di dalam tenant: `owner`, `manager`, `staff`.

### 2. Template sertifikat
- Upload gambar desain sertifikat (orientasi landscape/portrait, dengan kategori).
- **Dual template**: satu template bisa punya dua sisi, yaitu **sertifikat** (depan) dan **lembar nilai / score** (belakang).
- Status template: `draft` (belum diatur) atau `ready` (layout sudah lengkap dan siap dipakai generate).
- Thumbnail WebP dibuat otomatis di server dengan `sharp` supaya daftar template cepat dimuat.

### 3. Editor layout (`/templates/configure`)
Editor kanvas drag-and-drop untuk menempatkan elemen di atas desain:
- **Text layer**: font, ukuran, warna, alignment, rich text (gaya campuran dalam satu teks), dan **variabel dinamis** seperti `{name}` atau `{score}` yang nanti diganti dengan data peserta.
- **Photo layer**: foto, logo, tanda tangan, dekorasi, dengan masker bentuk (lingkaran, elips, rounded rect, poligon).
- **QR code layer**: QR yang mengarah ke link verifikasi sertifikat.
- Posisi disimpan dalam **persentase** (0–1), sehingga hasilnya konsisten di ukuran kanvas berapa pun.
- Hasil layout disimpan ke kolom `templates.layout_config` (JSONB).

### 4. Data peserta (`/data`)
- CRUD data peserta/member: nama, email, organisasi, telepon, pekerjaan, tanggal lahir, alamat, kota, catatan.
- **Import dari Excel** (`xlsx`).
- URL lama `/members` otomatis di-redirect ke `/data`.

### 5. Generate sertifikat (`/certificates`)
Ada dua mode:
- **Quick Generate**: cepat, memakai template yang statusnya `ready`.
- **Wizard Generate**: 4 langkah, yaitu ① pilih template → ② pilih sumber data → ③ isi/mapping data → ④ ringkasan.

Sumber data bisa dari **member yang sudah tersimpan** atau dari **file Excel**. Untuk Excel, kolom dipetakan otomatis ke variabel template dengan *fuzzy matching* (algoritma Levenshtein), lalu bisa dikoreksi manual. Template dual butuh dua Excel: data utama dan data nilai.

Rendering dilakukan di **browser** memakai `<canvas>`, kemudian gambar diunggah ke Supabase Storage dalam dua versi: PNG (kualitas tinggi) dan WebP (preview).

Pilihan format tanggal: `dd-mm-yyyy`, `mm-dd-yyyy`, `yyyy-mm-dd`, dan format Indonesia (`23 Oktober 2026`). Untuk nilai, tersedia helper predikat dan format nilai prestasi.

### 6. Distribusi
- **Kirim email** dengan sertifikat (dan lembar nilai) sebagai lampiran, lewat SMTP (`nodemailer`).
- **Ekspor** ke PDF A4 (`jsPDF`) atau PNG.
- **Bagikan link** publik.

### 7. Verifikasi & pencarian publik
- Halaman beranda berisi kotak pencarian sertifikat (berdasarkan nama atau nomor), dengan filter kategori dan rentang tanggal.
- Halaman verifikasi `/cek/[nomor]` menampilkan badge **"Verified Certificate"**, detail sertifikat, dan overlay **expired** jika sudah lewat masa berlaku.
- Link pendek `/c/[xid]` di-redirect ke halaman verifikasi.

### 8. Lain-lain
- Dua bahasa: **Indonesia & Inggris** (`src/contexts/language/translations/`).
- **Dark / light mode**.
- Halaman profil dengan upload & crop avatar dan username unik.
- Login dengan **email+password, Google, atau GitHub** (Supabase Auth).
- Tombol "Subscription" untuk user biasa yang belum berlangganan. Flag-nya ada di kolom `email_whitelist.subscription`.

---

## Tech Stack

| Bagian | Teknologi |
|---|---|
| Framework | **Next.js 16** (App Router), **React 19**, TypeScript |
| Styling / UI | Tailwind CSS 3, shadcn/ui (Radix UI), Framer Motion, lucide icons |
| Backend / DB | **Supabase** (self-hosted): PostgreSQL, Auth, Storage, Row Level Security |
| Data fetching | Hook custom + Supabase client |
| Render sertifikat | HTML Canvas (client), `qrcode` |
| Ekspor | `jspdf` (PDF), `xlsx` (Excel, build resmi SheetJS) |
| Image processing (server) | `sharp` (thumbnail WebP) |
| Email | `nodemailer` (SMTP, fallback ke akun test Ethereal) |
| Validasi | `zod` |
| Kualitas kode | ESLint (aturan arsitektur), Prettier, EditorConfig |
| Process manager | PM2 (cluster mode) |

---

## Peran Pengguna & Hak Akses

Ada **dua lapis peran**.

### a. Peran global
Disimpan di tabel `email_whitelist.role` (dengan fallback ke `users.role`) dan dibaca di [src/features/auth/service.ts](src/features/auth/service.ts).

| Role | Akses |
|---|---|
| `owner` | Semua menu dashboard: Tenants, Certificates, Templates, Data |
| `manager` | Sama seperti owner di menu sidebar |
| `staff` | Sama seperti owner di menu sidebar |
| `user` | Hanya Home, About, FAQ, Profile (serta pencarian publik) |
| *(tidak login)* | Home, pencarian, halaman verifikasi, About, FAQ |

Nama role lama otomatis dipetakan ke yang baru:

| Lama | Baru |
|---|---|
| `admin` | `owner` |
| `team`, `member` | `manager` |
| `public` | `user` |

User baru yang login pertama kali otomatis mendapat role `user`. Untuk menaikkan role, gunakan script `npm run whitelist:add`.

### b. Peran di dalam tenant
Disimpan di tabel `tenant_members.role`: `owner`, `manager`, atau `staff`. Peran ini yang menentukan apakah seseorang boleh mengubah sertifikat atau template **milik tenant tertentu**.

> Menu sidebar diatur di [src/components/modern-sidebar.tsx](src/components/layout/ModernSidebar.tsx). Pembatasan akses dilakukan **di sisi client** (menyembunyikan menu/halaman) dan lewat RLS Supabase. Tidak ada middleware auth di server. Lihat [Catatan & Temuan](#catatan--temuan-penting).

---

## Alur Kerja Utama

### Membuat sertifikat dari nol

```mermaid
sequenceDiagram
    actor Admin
    participant App as Certify (browser)
    participant API as Next.js API
    participant SB as Supabase

    Admin->>App: Buat tenant (sekali saja)
    Admin->>App: Upload template (gambar desain)
    App->>API: POST /api/templates/create
    API->>SB: insert templates + upload ke bucket "templates"
    API->>API: generate thumbnail (sharp)
    Admin->>App: Buka /templates/configure, atur layer teks/foto/QR
    App->>API: POST /api/templates/save-layout
    API->>SB: update templates.layout_config, status = ready
    Admin->>App: Tambah peserta di /data atau upload Excel
    Admin->>App: /certificates → Quick / Wizard Generate
    App->>App: Render ke canvas (ganti {variabel} dengan data)
    App->>SB: upload PNG + WebP ke bucket "certificates"
    App->>SB: insert certificates (certificate_no, xid, public_id, ...)
    Admin->>App: Kirim email
    App->>API: POST /api/send-certificate
    API-->>Admin: email terkirim via SMTP
```

### Verifikasi oleh publik
1. Peserta menerima email berisi sertifikat dan link, atau ada QR di sertifikatnya.
2. Link mengarah ke `/c/{xid}`. `src/proxy.ts` lalu me-redirect ke `/c/redirect/{xid}`, yang mencari sertifikatnya, lalu ke `/cek/{certificate_no}`.
3. Halaman `/cek/...` menampilkan sertifikat beserta status verified/expired, dan pengunjung bisa mengunduh PDF/PNG.

### Login
1. User login (email, Google, atau GitHub) → Supabase Auth.
2. OAuth kembali ke `/auth/callback`. Data user di-upsert lewat `/api/users/upsert` dan disinkronkan ke `email_whitelist` lewat `/api/email-whitelist/sync`.
3. Role dibaca dari `email_whitelist` dan disimpan di `AuthContext` ([src/contexts/AuthContext.tsx](src/contexts/AuthContext.tsx)).

---

## Daftar Halaman

| Route | Akses | Fungsi |
|---|---|---|
| `/` | Publik | Landing page + kotak pencarian sertifikat |
| `/search` | Publik | Hasil pencarian sertifikat, dengan filter |
| `/cek/[...certificate_no]` | Publik | **Halaman verifikasi** sertifikat (lookup via `certificate_no` atau `check_number`) |
| `/certificate/[certificate_no]` | Publik | Halaman detail sertifikat (versi lain dari verifikasi) |
| `/c/[xid]` → `/c/redirect/[id]` | Publik | Link pendek, di-redirect ke `/cek/...` |
| `/about`, `/faq`, `/categories` | Publik | Halaman informasi |
| `/auth/callback` | Publik | Callback OAuth Google/GitHub |
| `/invite/[token]` | Login | Menerima undangan bergabung ke tenant |
| `/profile` | Login | Edit profil, avatar, username |
| `/tenants` | Owner/Manager/Staff | Daftar & buat tenant |
| `/tenants/[tenantId]` | Owner/Manager/Staff | Detail tenant, anggota, aktivitas |
| `/templates` | Owner/Manager/Staff | Kelola template |
| `/templates/configure` | Owner/Manager/Staff | **Editor layout** template |
| `/data` | Owner/Manager/Staff | Kelola data peserta (alias lama: `/members`) |
| `/certificates` | Owner/Manager/Staff | Kelola, generate, ekspor, dan kirim sertifikat |

---

## Daftar API Route

Semua ada di [src/app/api/](src/app/api/). Setiap route diklasifikasikan (lihat [docs/SECURITY.md](docs/SECURITY.md#2-klasifikasi-setiap-endpoint)). Sebagian besar memakai service role key, sehingga **melewati RLS** dan wajib memeriksa siapa pemanggilnya.

**Akses:** `PUBLIC` = siapa saja · `LOGIN` = user login · `DASHBOARD` = login + role owner/manager/staff · `TENANT` = anggota tenant pemilik data · `INTERNAL` = hanya script (header `x-internal-secret`).

| Endpoint | Method | Akses | Fungsi |
|---|---|---|---|
| `/api/auth/register` | POST | PUBLIC | Registrasi email+password, buat baris `email_whitelist` (role selalu `user`) |
| `/api/users/upsert` | POST | LOGIN | Buat/perbarui baris `users` milik pemanggil (role ditentukan server) |
| `/api/email-whitelist/sync` | POST | LOGIN | Sinkronkan profil pemanggil ke `email_whitelist` setelah login |
| `/api/email-whitelist/verify` | POST | LOGIN | Tandai email pemanggil terverifikasi |
| `/api/profile` | GET, PATCH | LOGIN | Baca/ubah profil **milik sendiri** |
| `/api/profile/username-check` | GET | PUBLIC | Cek ketersediaan username |
| `/api/subscription/demo` | POST | LOGIN | Demo upgrade ke owner (Rp0) |
| `/api/tenants/[tenantId]/members` | GET | TENANT | Daftar anggota tenant beserta profil |
| `/api/tenants/invites/accept` | POST | LOGIN | Terima undangan tenant (role maks manager) |
| `/api/templates` | GET | DASHBOARD | Daftar template |
| `/api/templates/create` · `update` · `delete` · `save-layout` | POST · PUT · DELETE · POST | TENANT | CRUD template dan simpan `layout_config` |
| `/api/template-image` | GET | PUBLIC | Proxy gambar dari bucket `templates` saja |
| `/api/upload-to-storage` | POST | DASHBOARD | Upload PNG/WebP ke bucket `certificates` |
| `/api/send-certificate` | POST | DASHBOARD | Kirim email dengan lampiran sertifikat |
| `/api/generate-single-thumbnail` | POST | TENANT | Thumbnail untuk satu template |
| `/api/generate-thumbnail` | POST | DASHBOARD | Thumbnail WebP dari gambar (sharp), simpan lokal (legacy) |
| `/api/upload-template` · `/api/delete-template` | POST · DELETE | DASHBOARD | Simpan/hapus file template lokal di `public/template/` (legacy) |
| `/api/save-generated-certificate` · `/api/save-generated-score` | POST | DASHBOARD | Simpan PNG ke `public/generate/` (legacy) |
| `/api/regenerate-thumbnails` · `/api/migrate-to-storage` · `/api/cleanup-orphaned-images` | POST | INTERNAL | Operasi maintenance lintas tenant |
| `/api/debug/check-table` | GET | INTERNAL | Debug; selalu 404 di production |

---

## Struktur Folder

Ringkasan. Penjelasan lengkap, tabel "taruh di mana?", dan aturan dependensi: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

```
certify/
├── src/
│   ├── proxy.ts              # redirect /c/{xid} → /c/redirect/{xid}
│   ├── app/
│   │   ├── (public)/         # halaman tanpa login: /, search, cek, certificate, c, about, faq, ...
│   │   ├── (dashboard)/      # halaman butuh login: tenants, templates, certificates, data, profile
│   │   └── api/              # route handler
│   ├── features/             # logika per fitur: auth, profile, tenants, members, templates,
│   │                         #   certificates, search, verification
│   │                         #   (types.ts, queries.ts, mutations.ts, service.ts, hooks/, components/)
│   ├── components/           # ui/ (shadcn), layout/ (header, sidebar), shared/ (generik)
│   ├── contexts/             # Auth, Theme, Modal, language (id/en)
│   ├── hooks/                # hook generik
│   ├── lib/                  # auth/ (guard API), security/, supabase/client.ts, render/, utils/
│   └── types/                # tipe lintas fitur
├── migrations/               # SQL skema (001–009), dijalankan manual di Supabase
├── scripts/                  # alat Node: admin/, storage/, migrations/, dev/, sql/  (lihat scripts/README.md)
├── docs/  .claude/rules/     # dokumentasi pengembang dan aturan per area
├── public/                   # aset statis (public/template & public/generate = penyimpanan lokal legacy)
├── next.config.js            # satu-satunya config Next
├── ecosystem.config.js       # PM2 (production)
├── .gitlab-ci.yml            # pipeline deploy otomatis (push ke main = deploy)
├── Dockerfile                # image Node 24 (port 3019)
└── vercel.json               # config bila deploy ke Vercel (tidak dipakai CI saat ini)
```

---

## Database & Storage

Database memakai **Supabase (PostgreSQL)**. Folder `migrations/` **hanya berisi perubahan tambahan**. Skema dasar tabel-tabel utama (`certificates`, `templates`, `members`, `users`, `tenants`, dan lainnya) **tidak ada di repo** dan dibuat langsung di dashboard Supabase. Untuk melihat skema lengkap, buka dashboard Supabase project-nya.

### Tabel

| Tabel | Isi |
|---|---|
| `certificates` | Sertifikat yang sudah di-generate: `certificate_no`, `check_number`, `xid`, `public_id`, `is_public`, nama, tanggal terbit/kedaluwarsa, kategori, `template_id`, `member_id`, `tenant_id`, URL gambar (PNG + thumbnail WebP, sertifikat + nilai), `text_layers` |
| `templates` | Desain sertifikat: nama, kategori, orientasi, path gambar & thumbnail, dukungan dual template, `layout_config` (JSONB), `status` (draft/ready), `use_check_number`, `tenant_id` |
| `members` | Data peserta per tenant |
| `scores` | Tabel nilai terpisah (migrasi 003). Saat ini nilai lebih banyak disimpan lewat `certificates.score_image_url` |
| `tenants` | Organisasi: nama, slug, `owner_user_id`, tipe, deskripsi, logo, cover, status (`active`/`archived`) |
| `tenant_members` | Relasi user ↔ tenant beserta role (`owner`/`manager`/`staff`) dan status |
| `tenant_invites` | Token undangan ke tenant (dengan `expires_at`) |
| `users` | Data user aplikasi (id = id Supabase Auth) |
| `email_whitelist` | **Sumber utama profil & role**: email, nama, username, gender, avatar, role, provider, `subscription`, dll |

### Storage bucket

| Bucket | Isi |
|---|---|
| `templates` | Gambar desain & thumbnail template, termasuk `expired.png` untuk overlay sertifikat kedaluwarsa |
| `certificates` | Hasil generate (PNG + WebP) |
| `profile` | Foto profil user |
| `tenants` | Logo & cover tenant |

### RLS (Row Level Security)
Kondisi di database saat ini (migrasi 001 & 003), **sebelum** migrasi 009 dijalankan:
- Publik (`anon`) boleh **membaca** sertifikat/score yang `is_public = true`, serta **semua** template dan **semua** member.
- Semua user yang login boleh baca/tulis/hapus **semua** sertifikat dan score, tanpa cek tenant.

[`migrations/009_security_rls_hardening.sql`](migrations/009_security_rls_hardening.sql) memperbaikinya (akses per tenant, data peserta tidak publik). File itu **belum dijalankan**; ikuti panduannya dan [docs/DATABASE.md](docs/DATABASE.md).

---

## Konsep Penting

| Istilah | Penjelasan |
|---|---|
| **`certificate_no`** | Nomor sertifikat otomatis berformat `YYMMDD` + 3 digit urut, misalnya `261023001`. Maksimal **999 sertifikat per hari**. Bisa juga diisi manual. |
| **`check_number`** | Nomor urut alternatif (`001`, `002`, …) untuk template yang mengaktifkan `use_check_number`. Bisa dipakai di URL `/cek/001`. |
| **`xid`** | ID pendek (16–20 karakter) untuk link ringkas `/c/{xid}`. Menggantikan UUID lama; ada script migrasinya (`npm run migrate:xid`). |
| **`public_id`** | ID publik (UUID) untuk akses tanpa login. Kolom `is_public` menentukan apakah sertifikat bisa dilihat publik. |
| **Dual template** | Template dengan dua gambar: sisi sertifikat dan sisi lembar nilai. Masing-masing punya layer sendiri di `layout_config`. |
| **`layout_config`** | JSON berisi semua layer (teks, foto, QR), setting font, dan ukuran kanvas. Template baru berstatus `ready` setelah layout-nya disimpan. |
| **Variabel `{nama}`** | Teks di layer yang berisi `{nama_variabel}` akan diganti dengan data peserta atau kolom Excel saat generate. Lihat [src/lib/utils/variable-parser.ts](src/lib/utils/variable-parser.ts). |
| **Posisi persentase** | Koordinat layer disimpan sebagai `xPercent`/`yPercent` (0–1) supaya hasil render sama di resolusi apa pun. |

---

## Menjalankan di Lokal

### Prasyarat
- Node.js 24 (`nvm use` membaca `.nvmrc`)
- Akses ke project Supabase (URL, anon key, service role key)
- (Opsional) Akun SMTP untuk mengirim email

### Langkah

```bash
# 1. Install dependency
npm install

# 2. Buat file environment
cp .env.example .env.local
#    lalu isi nilainya (lihat tabel di bawah)

# 3. Jalankan dev server
npm run dev            # atau: npm run dev:turbo
# buka http://localhost:3000
```

### Environment variables

Daftar lengkap dengan komentar ada di [.env.example](.env.example). **Jangan pernah commit `.env.local`.**

| Variabel | Wajib | Keterangan |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | ✅ | URL project Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | ✅ | Anon key (aman untuk browser) |
| `SUPABASE_SERVICE_ROLE_KEY` | ✅ | Service role key, **rahasia, server-only** |
| `NEXT_PUBLIC_APP_URL` | ✅ | URL publik aplikasi (link sertifikat, resolusi path gambar saat kirim email) |
| `INTERNAL_API_SECRET` | ✅ | ≥32 karakter (`openssl rand -hex 32`); untuk script yang memanggil route INTERNAL |
| `NEXT_PUBLIC_AUTH_REDIRECT_URL` | ⚪ | URL callback OAuth di production, mis. `https://domain.com/auth/callback` |
| `NEXT_PUBLIC_BASE_URL` | ⚪ | Base URL alternatif untuk membuat link |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` | ⚪ | SMTP untuk mengirim email |
| `EMAIL_FROM` | ⚪ | Alamat pengirim email (selalu dari server, tidak dari request) |
| `ETHEREAL` | ⚪ | `true` = kirim ke inbox tes Ethereal (dev saja) |

### Setup database baru
Jika memakai project Supabase baru, skema dasar tabel harus dibuat dulu (tidak ada di repo), lalu jalankan file di `migrations/` secara berurutan lewat SQL Editor Supabase. Terakhir, buat bucket storage: `templates`, `certificates`, `profile`, `tenants`.

---

## Script npm

Detail dan peta folder `scripts/`: [scripts/README.md](scripts/README.md).

| Perintah | Fungsi |
|---|---|
| `npm run dev` / `dev:turbo` | Dev server (Webpack / Turbopack) |
| `npm run build` / `start` | Build & jalankan mode production |
| `npm run typecheck` | `tsc --noEmit` (build mengabaikan error tipe, jadi wajib dijalankan) |
| `npm run lint` | ESLint (0 error; warning lama adalah backlog) |
| `npm run format` / `format:check` | Prettier untuk `src/` |
| `npm run find:unused` | File `src/` yang tidak terjangkau dari route manapun |
| `npm run clean` / `fix:build` | Hapus cache `.next` / perbaiki error build umum |
| `npm run whitelist:add -- <email> <role>` · `whitelist:list` · `whitelist:remove` | **Kelola role user** (cara resmi menjadikan seseorang owner/manager/staff) |
| `npm run sync:auth-whitelist` (+ `:dry`, `:verify`) | Sinkronkan user Supabase Auth ke `email_whitelist` |
| `npm run check:storage` · `thumbnails:regenerate` | Cek Storage / buat ulang thumbnail template |
| `npm run migrate:storage` (+ `:dry`, `:all`) · `migrate:xid` (+ `:verify`) | Migrasi data sekali jalan ([penjelasan](scripts/migrations/README.md)) |

---

## Deployment

Ada tiga konfigurasi deploy di repo. Yang benar-benar aktif adalah **GitLab CI + PM2**.

### 1. GitLab CI → server sendiri (aktif)
File [.gitlab-ci.yml](.gitlab-ci.yml). Setiap push ke branch `main`:
1. Runner GitLab (tag `nodejs`) menjalankan `npm install` dan `npm run build`.
2. Hasilnya di-`rsync` ke server internal (lihat alamatnya di `.gitlab-ci.yml`) di folder `/www/wwwroot/certify/`.
3. Di server: `chown` ke user `www`, `npm install --production`, lalu `pm2 startOrReload ecosystem.config.js`.

PM2 ([ecosystem.config.js](ecosystem.config.js)) menjalankan `next start -p 3000` dalam **cluster mode** (semua core CPU), dengan auto-restart jika memori melebihi 4 GB.

> **Artinya: push ke `main` = langsung deploy ke production.**

### 2. Docker (alternatif)
[Dockerfile](Dockerfile) membangun image Node 20 yang berjalan di **port 3019**.

### 3. Vercel (alternatif)
[vercel.json](vercel.json) mengatur region `sin1` (Singapura) dan batas waktu API 60 detik.

---

## Status & Catatan

**Keamanan.** Audit dan perbaikan (autentikasi semua route API, SSRF, path traversal, upgrade dependency, Node 24, header keamanan) sudah dikerjakan; lihat [docs/SECURITY_REMEDIATION_PLAN.md](docs/SECURITY_REMEDIATION_PLAN.md) untuk status dan **langkah manual yang masih tersisa** (rotasi kunci, upgrade Node di server, migrasi RLS 009).

**Kualitas kode & struktur.** Daftar hutang teknis yang diketahui (file besar, warning lint, PWA setengah jadi, session di `localStorage`): [docs/ARCHITECTURE.md §7](docs/ARCHITECTURE.md#7-hutang-struktur-yang-diketahui).

**Masalah yang masih berlaku:**
- `certificate_no` dan `check_number` dihitung di client (ambil nomor terakhir lalu +1), sehingga dua orang yang generate bersamaan bisa mendapat nomor sama. `check_number` diurutkan **per template**, sedangkan lookup `/cek/{nomor}` mencari tanpa filter template; jika dua template punya `001`, halaman verifikasi bisa gagal.
- Skema database dasar tidak ada di repo (lihat [docs/DATABASE.md](docs/DATABASE.md)); migrasi `006` dan `008` masing-masing dipakai dua file.
- `next.config.js` mengabaikan error TypeScript saat build. Jalankan `npm run typecheck`.
- Belum ada test otomatis.
- Teks di About/FAQ masih menyebut peran "Admin, Tim, Publik", padahal kode memakai owner/manager/staff/user.

### Riwayat
Repo ini punya sekitar 370 commit dari beberapa kontributor magang, dari 16 Oktober 2025 (commit pertama) sampai 21 Mei 2026 (commit terakhir sebelum perbaikan keamanan dan penataan struktur).
