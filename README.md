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
| [docs/MCP.md](docs/MCP.md) | MCP Supabase self-host untuk AI agent (endpoint, auth, konfigurasi client) |
| [docs/PWA.md](docs/PWA.md) | Cara kerja PWA, ikon, service worker, cara menguji |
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
12. [Script pnpm](#script-pnpm)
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
- **PWA**: aplikasi bisa dipasang ke layar utama (Chrome/Edge/Android/iOS), dan menampilkan halaman offline saat tidak ada koneksi. Detail dan batasannya: [docs/PWA.md](docs/PWA.md).
- Dua bahasa: **Indonesia & Inggris** (`src/contexts/language/translations/`).
- **Dark / light mode**.
- Halaman profil dengan upload & crop avatar dan username unik.
- Login dengan **email+password, Google, atau GitHub** (Supabase Auth).
- Tombol "Subscription" untuk user biasa yang belum berlangganan. Flag-nya ada di kolom `profiles.subscription`.

---

## Tech Stack

| Bagian | Teknologi |
|---|---|
| Framework | **Next.js 16** (App Router), **React 19**, TypeScript |
| Styling / UI | Tailwind CSS 3, shadcn/ui (Radix UI), Framer Motion, lucide icons |
| Backend / DB | **Supabase** (self-hosted): PostgreSQL, Auth, Storage, Row Level Security |
| Data fetching | Hook custom + Supabase client |
| Render sertifikat | HTML Canvas (client), `qrcode` |
| Ekspor | `pdf-lib` + `@pdf-lib/fontkit` (PDF vektor, [docs/CERTIFICATE_PDF.md](docs/CERTIFICATE_PDF.md)), `jspdf` (PDF dari gambar, cadangan), `xlsx` (Excel, build resmi SheetJS) |
| Image processing (server) | `sharp` (thumbnail WebP) |
| Email | `nodemailer` (SMTP, fallback ke akun test Ethereal) |
| Validasi | `zod` |
| Kualitas kode | ESLint (aturan arsitektur), Prettier (config di `package.json`), EditorConfig |
| Test | Vitest (unit), Playwright (E2E smoke) |
| Package manager | **pnpm 10** (versi dikunci di `packageManager`) |
| Process manager | PM2 (cluster mode) |

---

## Peran Pengguna & Hak Akses

Ada **dua lapis peran**.

### a. Peran global
Disimpan di tabel `profiles.role` (satu baris per akun Supabase Auth, kuncinya ID akun) dan dibaca di [src/features/auth/service.ts](src/features/auth/service.ts). Browser hanya boleh **membaca** baris miliknya sendiri; mengubah role hanya bisa lewat server (service role).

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

Akun baru otomatis mendapat profil dengan role `user`, dibuat oleh trigger database saat akun terbentuk (tidak ada daftar putih email). Untuk menaikkan role, gunakan `pnpm user:role <email> <role>`.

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
2. OAuth kembali ke `/auth/callback`. Profil sudah dibuat oleh trigger database saat akun terbentuk (nama dan avatar dari penyedia login), jadi tidak ada langkah sinkronisasi dari browser.
3. Role dan subscription dibaca dari `profiles` (baris sendiri) dan disimpan di `AuthContext` ([src/contexts/AuthContext.tsx](src/contexts/AuthContext.tsx)).

---

## Daftar Halaman

| Route | Akses | Fungsi |
|---|---|---|
| `/` | Publik | Landing page + kotak cek sertifikat |
| `/search` | Publik | Cek sertifikat publik berdasarkan nomor, nama lengkap penerima (harus persis, huruf besar/kecil diabaikan; sebagian nama tidak didukung agar daftar penerima tidak bisa ditelusuri), atau tautan. Nomor persis langsung membuka `/cek` |
| `/cek/[...certificate_no]` | Publik | **Halaman verifikasi** sertifikat (lookup via `certificate_no` atau `check_number`) |
| `/c/[xid]` → `/c/redirect/[id]` | Publik | Link pendek, di-redirect ke `/cek/...` |
| `/about`, `/faq` | Publik | Halaman informasi |
| `/masuk`, `/daftar` | Publik | Masuk dan buat akun (email atau Google). `?next=` membawa kembali ke halaman asal |
| `/lupa-sandi`, `/atur-ulang-sandi` | Publik | Kirim tautan atur ulang kata sandi, lalu buat kata sandi baru |
| `/auth/callback` | Publik | Callback OAuth Google dan tautan email |
| `/certificate/*`, `/categories` | Publik | Alamat lama, dialihkan ke `/cek/*` dan `/search` |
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
| `/api/auth/register` | POST | PUBLIC | Registrasi email+password lewat Supabase Auth saja; profil (role `user`) dibuat trigger database |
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
| `/api/regenerate-thumbnails` | POST | INTERNAL | Buat ulang thumbnail semua template (script `pnpm thumbnails:regenerate`) |
| `/api/debug/check-table` | GET | INTERNAL | Debug; selalu 404 di production |

---

## Struktur Folder

Ringkasan. Penjelasan lengkap, tabel "taruh di mana?", dan aturan dependensi: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

```
certify/
├── src/
│   ├── proxy.ts              # redirect /c/{xid} → /c/redirect/{xid}
│   ├── app/
│   │   ├── (site)/           # desain baru: (main) = /, about, faq, search, cek, c; (auth) = masuk, daftar, ...
│   │   ├── (legacy)/         # dashboard lama (dibekukan): tenants, templates, certificates, data, profile
│   │   └── api/              # route handler
│   ├── features/             # logika per fitur: auth, profile, tenants, members, templates,
│   │                         #   certificates, search, verification, marketing
│   │                         #   (types, queries, mutations, server.ts [DAL server-only], service, hooks/, components/)
│   ├── components/           # ui/ (shadcn), layout/ (header, sidebar), shared/ (generik)
│   ├── contexts/             # Auth, Theme, Modal, language (id/en)
│   ├── hooks/                # hook generik
│   ├── lib/                  # auth/ (guard API), security/, supabase/{client,server}.ts, render/, utils/
│   └── types/                # tipe lintas fitur
├── e2e/                      # Playwright smoke test (unit test ada di samping file: *.test.ts)
├── supabase/                 # skema sebagai kode (Supabase CLI): migrations/, seed.sql, tests/database/ (pgTAP)
├── scripts/                  # alat Node: admin/, storage/, migrations/, dev/, sql/  (lihat scripts/README.md)
├── docs/                     # dokumentasi pengembang (indeks: docs/README.md), ADR di docs/adr/
├── .claude/                  # rules/ per area, skills/ proyek, settings.json (izin agen)
├── public/                   # aset statis: ikon PWA (icons/), sw.js, offline.html, logo
├── package.json              # script, dependency, config Prettier
├── pnpm-lock.yaml            # lockfile (satu-satunya; npm/yarn tidak dipakai)
├── pnpm-workspace.yaml       # setting pnpm (bukan monorepo)
├── next.config.js            # satu-satunya config Next
├── ecosystem.config.js       # PM2 (production)
└── .gitlab-ci.yml            # CI: cek di semua branch; build + deploy di main
```

Config tool lain di root: `tsconfig.json`, `eslint.config.mjs`, `tailwind.config.mjs`, `postcss.config.js`, `components.json` (shadcn), `vitest.config.mts`, `playwright.config.ts`, `.editorconfig`, `.nvmrc`.

---

## Database & Storage

Database memakai **Supabase self-hosted (PostgreSQL 17)**. Seluruh skema ada di repo sebagai migrasi Supabase CLI di [`supabase/migrations/`](supabase/migrations), diuji dengan pgTAP di stack lokal (Docker), lalu diterapkan ke server dengan `supabase db push`. Panduan lengkap: [docs/DATABASE.md](docs/DATABASE.md).

### Tabel

| Tabel | Isi |
|---|---|
| `certificates` | Sertifikat yang sudah di-generate: `certificate_no`, `check_number`, `xid`, `public_id`, `is_public`, nama, tanggal terbit/kedaluwarsa, kategori, `template_id`, `member_id`, `tenant_id`, URL gambar (PNG + thumbnail WebP, sertifikat + nilai), `text_layers` |
| `templates` | Desain sertifikat: nama, kategori, orientasi, path gambar & thumbnail, dukungan dual template, `layout_config` (JSONB), `status` (draft/ready), `tenant_id` |
| `members` | Data peserta per tenant |
| `tenants` | Organisasi: nama, slug, `owner_user_id`, tipe, deskripsi, logo, cover, status (`active`/`archived`) |
| `tenant_members` | Relasi user ↔ tenant beserta role (`owner`/`manager`/`staff`) dan status |
| `tenant_invites` | Token undangan ke tenant (dengan `expires_at`) |
| `certificate_counters` | Counter nomor sertifikat, hanya diubah lewat fungsi `next_certificate_seq()` |
| `certificate_render_data` | Bahan render sertifikat (untuk render ulang setelah edit), hanya untuk anggota tenant |
| `profiles` | **Sumber utama profil & role**, satu baris per akun (id = id Supabase Auth): nama, username, gender, avatar, `role`, `subscription`, `is_active`, provider. Dibuat trigger database; hanya server yang bisa menulis |

### Storage bucket

| Bucket | Isi |
|---|---|
| `templates` | Gambar desain & thumbnail template, termasuk `expired.png` untuk overlay sertifikat kedaluwarsa |
| `certificates` | Hasil generate (PNG + WebP + PDF) |
| `profile` | Foto profil user |
| `tenants` | Logo & cover tenant |

### Akses (RLS + grant)
- Batas keamanan = **keanggotaan tenant**: setiap tabel milik tenant hanya bisa dibaca/ditulis anggota tenant itu.
- Pengunjung tanpa login hanya bisa membaca sertifikat `is_public`, template, dan `id/name/organization` peserta yang punya sertifikat publik. Semua akses publik ada di satu migrasi (`*_public_access.sql`).
- Tidak ada izin otomatis: setiap tabel diberi `GRANT` eksplisit; helper RLS ada di schema `private` yang tidak terekspos API.

---

## Konsep Penting

| Istilah | Penjelasan |
|---|---|
| **`certificate_no`** | Nomor sertifikat otomatis berformat `YYMMDD` + 3 digit urut, misalnya `261023001`. Maksimal **999 sertifikat per hari**. Bisa juga diisi manual. |
| **`check_number`** | Nomor urut alternatif (`001`, `002`, …) untuk template yang mengaktifkan `use_check_number`. Bisa dipakai di URL `/cek/001`. |
| **`xid`** | ID pendek (16–20 karakter) untuk link ringkas `/c/{xid}`. Menggantikan UUID lama; ada script migrasinya (`pnpm migrate:xid`). |
| **`public_id`** | ID publik (UUID) untuk akses tanpa login. Kolom `is_public` menentukan apakah sertifikat bisa dilihat publik. |
| **Dual template** | Template dengan dua gambar: sisi sertifikat dan sisi lembar nilai. Masing-masing punya layer sendiri di `layout_config`. |
| **`layout_config`** | JSON berisi semua layer (teks, foto, QR), setting font, dan ukuran kanvas. Template baru berstatus `ready` setelah layout-nya disimpan. |
| **Variabel `{nama}`** | Teks di layer yang berisi `{nama_variabel}` akan diganti dengan data peserta atau kolom Excel saat generate. Lihat [src/lib/utils/variable-parser.ts](src/lib/utils/variable-parser.ts). |
| **Posisi persentase** | Koordinat layer disimpan sebagai `xPercent`/`yPercent` (0–1) supaya hasil render sama di resolusi apa pun. |

---

## Menjalankan di Lokal

### Prasyarat
- Node.js 24 (`nvm use` membaca `.nvmrc`)
- pnpm 10: `corepack enable pnpm` (versi otomatis mengikuti `packageManager` di `package.json`)
- Akses ke project Supabase (URL, anon key, service role key)
- (Opsional) Akun SMTP untuk mengirim email

### Langkah

```bash
# 1. Install dependency
pnpm install

# 2. Buat file environment
cp .env.example .env.local
#    lalu isi nilainya (lihat tabel di bawah)

# 3. Jalankan dev server
pnpm dev            # Turbopack (default Next 16)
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

### Database lokal
Dengan Docker: `pnpm db:start` menjalankan Supabase lokal, menerapkan semua migrasi, dan mengisi data contoh (login `owner@certify.local` / `certify-local-dev`). Arahkan aplikasi ke sana lewat `.env.development.local` (URL dan key dari `pnpm db:status`). Database server baru cukup `supabase db push`; lihat [docs/DATABASE.md](docs/DATABASE.md).

---

## Script pnpm

Detail dan peta folder `scripts/`: [scripts/README.md](scripts/README.md).

| Perintah | Fungsi |
|---|---|
| `pnpm dev` | Dev server (Turbopack) |
| `pnpm build` / `start` | Build & jalankan mode production |
| `pnpm check` | Gabungan cepat: typecheck + lint + unit test (sama dengan CI) |
| `pnpm typecheck` | `next typegen` + `tsc --noEmit` (tipe rute ikut dicek) |
| `pnpm lint` | ESLint (0 error; warning lama adalah backlog) |
| `pnpm test` / `test:watch` / `test:coverage` | Unit test Vitest |
| `pnpm test:e2e` | Playwright smoke test ([docs/TESTING.md](docs/TESTING.md)) |
| `pnpm format` / `format:check` | Prettier untuk `src/` dan `e2e/` |
| `pnpm find:unused` | File `src/` yang tidak terjangkau dari route manapun |
| `pnpm clean` | Hapus cache `.next` |
| `pnpm db:start` / `db:stop` / `db:status` | Supabase lokal di Docker (migrasi + seed otomatis) |
| `pnpm db:reset` · `db:test` · `db:lint` | Bangun ulang DB lokal · test pgTAP · cek fungsi SQL |
| `pnpm db:new <nama>` · `db:diff` | Buat file migrasi baru · lihat selisih skema |
| `pnpm test:rls` | Uji RLS lewat REST dengan token sungguhan (lokal / project uji) |
| `pnpm user:role <email> <role>` · `user:status disable\|enable <email>` · `user:list` | **Kelola role user** (cara resmi menjadikan seseorang owner/manager/staff, atau menonaktifkan akun). Tambahkan `--dry-run` untuk melihat dulu |
| `pnpm check:storage` · `thumbnails:regenerate` | Cek Storage / buat ulang thumbnail template |
| `pnpm migrate:storage` (+ `:dry`, `:all`) · `migrate:xid` (+ `:verify`) | Migrasi data sekali jalan ([penjelasan](scripts/migrations/README.md)) |

---

## Deployment

Deploy aktif: **GitLab CI → server sendiri, dijalankan PM2**.

File [.gitlab-ci.yml](.gitlab-ci.yml):
- **Setiap branch dan merge request:** `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm typecheck`, `pnpm test`.
- **Push ke `main`:** ditambah `pnpm build`, lalu deploy:
  1. Runner (shell, tag `nodejs`) menyalin `.next/`, `node_modules/`, `public/`, `package.json`, `pnpm-lock.yaml`, `next.config.js`, dan `ecosystem.config.js` ke folder `deploy/`.
  2. Folder itu di-`rsync` ke server (alamat dan path dari variabel CI). Server **tidak** menjalankan `install` atau `build`.
  3. Di server: `chown` ke user `www`, lalu `pm2 startOrReload ecosystem.config.js`.

PM2 ([ecosystem.config.js](ecosystem.config.js)) menjalankan `next start -p 3000` dalam **cluster mode** (2 instance), restart otomatis bila memori melebihi 1 GB.

Runner butuh Node 24. pnpm diambil dari PATH; bila tidak ada, CI memasangnya lewat `corepack`.

> **Artinya: push ke `main` = langsung deploy ke production.**

---

## Status & Catatan

**Keamanan.** Audit dan perbaikan (autentikasi semua route API, SSRF, path traversal, upgrade dependency, Node 24, header keamanan) sudah dikerjakan; lihat [docs/SECURITY_REMEDIATION_PLAN.md](docs/SECURITY_REMEDIATION_PLAN.md) untuk status dan **langkah manual yang masih tersisa** (rotasi kunci, upgrade Node di server, adopsi baseline database).

**Kualitas kode & struktur.** Daftar hutang teknis yang diketahui (file besar, warning lint, thumbnail masih lokal, session di `localStorage`): [docs/ARCHITECTURE.md §7](docs/ARCHITECTURE.md#7-hutang-struktur-yang-diketahui).

**Masalah yang masih berlaku:**
- `certificate_no` dan `check_number` dihitung di client (ambil nomor terakhir lalu +1), sehingga dua orang yang generate bersamaan bisa mendapat nomor sama. `check_number` diurutkan **per template**, sedangkan lookup `/cek/{nomor}` mencari tanpa filter template; jika dua template punya `001`, halaman verifikasi bisa gagal.
- Production belum mengadopsi baseline migrasi baru; langkahnya di [docs/DATABASE.md §5.2](docs/DATABASE.md#52-sekali-saja-adopsi-baseline-di-database-yang-sudah-ada).
- Test otomatis baru mencakup fungsi murni di `src/lib/` dan smoke test halaman publik. E2E belum jalan di CI ([docs/TESTING.md](docs/TESTING.md)).
- Teks di About/FAQ masih menyebut peran "Admin, Tim, Publik", padahal kode memakai owner/manager/staff/user.

### Riwayat
Repo ini punya sekitar 370 commit dari beberapa kontributor magang, dari 16 Oktober 2025 (commit pertama) sampai 21 Mei 2026 (commit terakhir sebelum perbaikan keamanan dan penataan struktur).
