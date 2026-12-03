# Arsitektur & Struktur Folder

Dokumen ini menjelaskan **struktur yang berlaku sekarang**, di mana menaruh kode baru, dan aturan dependensi antar lapisan. Sebagian aturan dijaga otomatis oleh ESLint ([eslint.config.mjs](../eslint.config.mjs)).

Rujukan: [Next.js — Project Structure](https://nextjs.org/docs/app/getting-started/project-structure) (route groups, colocation) dan [Next.js — Data Security](https://nextjs.org/docs/app/guides/data-security). Pedoman server/client dan DAL: [NEXTJS_BEST_PRACTICES.md](NEXTJS_BEST_PRACTICES.md).

---

## 1. Prinsip

1. **`app/` hanya untuk routing.** Folder di `app/` menentukan URL. File `page.tsx` tipis. Halaman baru adalah **Server Component**: ambil data lewat DAL `features/<x>/server.ts`, ekspor `metadata`, lalu render view client dari `features/`. Halaman lama yang masih client memanggil satu hook halaman.
2. **Kode dikelompokkan per fitur (domain)**, bukan per jenis file. Semua yang dibutuhkan fitur "templates" ada di `src/features/templates/`.
3. **Ketergantungan satu arah:** `app → features → components/lib`. Lapisan bawah tidak mengenal lapisan atas.
4. **Server dan client dipisah tegas.** Modul server diawali `import "server-only"`. Service role key hanya hidup di `src/app/api/**`, `src/lib/auth/server-auth.ts`, dan `scripts/`.
5. **Satu cara untuk satu hal.** Satu client Supabase browser, satu helper auth server, satu engine render sertifikat, satu file config Next.

---

## 2. Struktur sekarang

```
certify/
├── CLAUDE.md  README.md  CONTRIBUTING.md
├── docs/                    # dokumentasi pengembang (indeks: docs/README.md, keputusan: docs/adr/)
├── .claude/rules/           # aturan per-area untuk AI assistant (dan bacaan bagus untuk manusia)
├── .claude/skills/          # alur kerja yang bisa dipanggil agen: /verify, /server-page, ...
├── e2e/                     # test Playwright (smoke halaman publik)
├── supabase/               # skema sebagai kode (Supabase CLI): migrations/, seed.sql, tests/database/ (pgTAP), config.jsonc
├── scripts/                 # alat bantu Node (admin, storage, migrations, dev, sql) + README
├── public/                  # aset statis: favicon, logo, icons/ (PWA), sw.js, offline.html
├── package.json             # script, dependency, config Prettier (key "prettier")
├── pnpm-lock.yaml  pnpm-workspace.yaml   # pnpm saja; jangan menambah package-lock.json/yarn.lock
├── next.config.js  tsconfig.json  eslint.config.mjs  tailwind.config.mjs  postcss.config.js
├── vitest.config.mts  playwright.config.ts  components.json (shadcn)  ecosystem.config.js (PM2)
├── .gitlab-ci.yml  .mcp.json  .nvmrc  .editorconfig  .env.example
└── src/
    ├── proxy.ts             # redirect /c/{xid} (bukan lapisan otorisasi)
    ├── app/
    │   ├── global-not-found.tsx  global-error.tsx  robots.ts  sitemap.ts  manifest.ts
    │   ├── (site)/          # ROOT LAYOUT BARU: layout.tsx (html, provider) + site.css + opengraph-image
    │   │   ├── (main)/      # dengan header + footer: /, about, faq, search, cek, c/redirect (+ not-found, error)
    │   │   └── (auth)/      # tampilan ramping dua kolom: masuk, daftar, lupa-sandi, atur-ulang-sandi, auth/callback, invite
    │   ├── (legacy)/        # root layout lama (layout.tsx + globals.css + not-found.tsx), dibekukan, dihapus di fase R6
    │   │   └── (dashboard)/ # butuh login: tenants, templates, certificates, data, profile (+ error.tsx)
    │   └── api/             # route handler (endpoint publik di internet)
    ├── features/            # logika per fitur (lihat bagian 4)
    │   ├── auth/  profile/  tenants/  members/  templates/
    │   └── certificates/  search/  verification/  marketing/ (landing, FAQ, Tentang)
    ├── components/
    │   ├── site/            # shell desain baru: SiteHeader, SiteFooter, PageHeader, Field, buttonStyles, Container, toggle, StatusMessage
    │   ├── ui/              # primitive shadcn (button, dialog, ...), tanpa logika bisnis
    │   ├── layout/          # shell lama (dibekukan): header, sidebar, avatar, switcher tema/bahasa, StatusScreen
    │   └── shared/          # komponen generik: ErrorBoundary, ConfirmToast
    ├── contexts/            # AuthContext, ThemeContext (lama), ModalContext, language/ (terjemahan id/en, server.ts = getT() dari cookie)
    ├── hooks/               # hook generik lintas fitur (useDebounce)
    ├── lib/
    │   ├── auth/            # server-auth.ts (guard API; SERVER ONLY)
    │   ├── api/             # authFetch (client)
    │   ├── security/        # safe-path, escapeHtml
    │   ├── supabase/        # client.ts (satu-satunya client browser), server.ts (anon untuk Server Component, server-only)
    │   ├── render/          # engine render sertifikat ke canvas
    │   ├── utils/           # util murni: cn, variable-parser, excel-mapping, qr-code, xid, ...
    │   └── cache/  constants/  debug/
    └── types/               # tipe lintas fitur (template-layout, rich-text, ...)
```

> **Aturan root.** Root hanya berisi config tool yang memang harus ada di sana dan dokumen utama. Jangan menambah folder baru di root. Data lokal (backup, dump SQL, template mentah) disimpan di luar repo atau di folder yang sudah di-gitignore (`/backups/`, `/Template/`). Config tool yang bisa ditaruh di `package.json` (Prettier) ditaruh di sana. Paket dikelola **hanya dengan pnpm**.

> **Dua root layout** ([ADR 0006](adr/0006-two-root-layouts-for-redesign.md)): `(site)` untuk desain baru, `(legacy)` untuk halaman lama. Pindah antar keduanya = full page load, sehingga CSS lama tidak bocor ke halaman baru. Aturan tampilan: [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md).

> Route group `(site)`, `(main)`, `(auth)`, `(legacy)`, `(dashboard)` **tidak muncul di URL**. Fungsinya hanya mengelompokkan folder. Cek akses tetap dilakukan di tiap halaman/hook dan di API + RLS, bukan oleh nama folder.

---

## 3. Mau menaruh kode baru? Lihat tabel ini

| Saya menulis…                                               | Taruh di                                                                                                                                                                                                                                                |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Halaman baru (atau halaman lama yang didesain ulang)        | `src/app/(site)/<url>/page.tsx` sebagai Server Component (skill `/server-page`), tampilan sesuai [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md). Interaksinya di island client kecil di `features/<fitur>/components/`. **Jangan** menambah halaman di `(legacy)` |
| Section halaman pemasaran (landing, nanti about/faq)        | `features/marketing/components/<halaman>/<Section>.tsx`, data berulang di `features/marketing/content.ts`                                                                                                                                               |
| Baca data di server (Server Component, `generateMetadata`)  | `features/<fitur>/server.ts` (`import "server-only"`, `cache()`); jangan diekspor dari `index.ts`                                                                                                                                                       |
| Judul/SEO halaman                                           | `export const metadata` / `generateMetadata` di `page.tsx`                                                                                                                                                                                              |
| Halaman 404 / error khusus segmen                           | `not-found.tsx` / `error.tsx` di folder segmen itu                                                                                                                                                                                                      |
| Unit test                                                   | `<nama>.test.ts` di samping file yang diuji ([TESTING.md](TESTING.md))                                                                                                                                                                                  |
| E2E test                                                    | `e2e/<alur>.spec.ts`                                                                                                                                                                                                                                    |
| Keputusan arsitektur                                        | `docs/adr/NNNN-judul.md`                                                                                                                                                                                                                                |
| Endpoint API                                                | `src/app/api/<kata-benda>/route.ts` (ikuti [.claude/rules/api-routes.md](../.claude/rules/api-routes.md))                                                                                                                                               |
| Komponen khusus satu fitur                                  | `features/<fitur>/components/<Nama>.tsx`                                                                                                                                                                                                                |
| Komponen yang dipakai ≥2 fitur, tanpa logika bisnis         | `components/shared/<Nama>.tsx`                                                                                                                                                                                                                          |
| Bagian kerangka situs baru (header, footer, tombol, toggle) | `components/site/<Nama>.tsx`                                                                                                                                                                                                                            |
| Button/dialog/input generik                                 | `components/ui/` (tambah lewat `pnpm dlx shadcn@latest add <nama>`, jangan tulis tangan)                                                                                                                                                                |
| Hook state/efek/fetch milik satu fitur                      | `features/<fitur>/hooks/use<Nama>.ts`                                                                                                                                                                                                                   |
| Hook generik (debounce, media query)                        | `src/hooks/use<Nama>.ts`                                                                                                                                                                                                                                |
| Query baca ke Supabase dari browser                         | `features/<fitur>/queries.ts`                                                                                                                                                                                                                           |
| Tulis/ubah/hapus data dari browser                          | `features/<fitur>/mutations.ts`                                                                                                                                                                                                                         |
| Logika domain murni (hitung, format, nomor)                 | `features/<fitur>/service.ts`                                                                                                                                                                                                                           |
| Tipe data fitur                                             | `features/<fitur>/types.ts`                                                                                                                                                                                                                             |
| Fungsi murni tanpa React/Supabase, dipakai banyak fitur     | `lib/utils/<nama>.ts`                                                                                                                                                                                                                                   |
| Konstanta                                                   | `lib/constants/<nama>.ts`                                                                                                                                                                                                                               |
| Tipe yang dipakai banyak fitur (layout template, rich text) | `src/types/<nama>.ts`                                                                                                                                                                                                                                   |
| Teks UI                                                     | `contexts/language/translations/id.ts` **dan** `en.ts`                                                                                                                                                                                                  |
| Script maintenance                                          | `scripts/<admin                                                                                                                                                                                                                                         | storage | migrations | dev>/` (lihat [scripts/README.md](../scripts/README.md)) |
| Perubahan skema database                                    | `pnpm db:new <nama>` → `supabase/migrations/<timestamp>_<nama>.sql`, plus test di `supabase/tests/database/` (skill `/db-migration`, [DATABASE.md](DATABASE.md))                                                                                        |
| Fitur baru yang besar                                       | folder baru `features/<nama>/` dengan anatomi bagian 4                                                                                                                                                                                                  |

---

## 4. Anatomi sebuah fitur

```
features/<fitur>/
├── index.ts          # API publik: tipe + fungsi data yang boleh dipakai fitur lain
├── types.ts          # tipe domain
├── queries.ts        # baca data dari browser (supabaseClient, tunduk RLS)
├── server.ts         # baca data di server (server-only, cache()); TIDAK diekspor dari index
├── mutations.ts      # tulis data
├── service.ts        # logika domain / helper
├── hooks/            # useXxxPage (untuk page.tsx), useXxx (pemakaian ulang)
└── components/       # komponen fitur (PascalCase.tsx), boleh bersubfolder per alur
```

Tidak semua fitur punya semua file. `search` dan `verification` tidak punya `queries.ts`: datanya dibaca di server lewat `server.ts` masing-masing (anon, tunduk RLS).

| Fitur          | Tanggung jawab                                                                                                                                                                                                                       |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `auth`         | halaman `/masuk`, `/daftar`, lupa/atur ulang sandi, callback OAuth, undangan; role (`roles.ts`); `redirects.ts` (`safeNextPath`, tujuan setelah masuk)                                                                               |
| `profile`      | profil pengguna, crop avatar                                                                                                                                                                                                         |
| `tenants`      | organisasi, anggota, undangan, halaman detail tenant                                                                                                                                                                                 |
| `members`      | data peserta + import Excel                                                                                                                                                                                                          |
| `templates`    | CRUD template, editor layout (`configure/`), editor rich text (`editor/`)                                                                                                                                                            |
| `certificates` | daftar sertifikat, generate (Quick & Wizard di `components/generate/`), ekspor, email                                                                                                                                                |
| `search`       | pencarian publik `/search`: dirender di server dari `searchParams`, `server.ts` (DAL), `service.ts` (membaca kueri, diuji). Nama dan nomor dicocokkan sebagian (`or` + `ilike` dengan nilai dikutip; wildcard dari pengguna dibuang) |
| `marketing`    | landing `/`, `/faq`, `/about`, panel `AuthShowcase` (Server Component, data di `content.ts`)                                                                                                                                         |
| `verification` | halaman publik `/cek/...`, `/certificate/...`, short link `/c/...`; punya `server.ts` (DAL publik)                                                                                                                                   |

**Mengimpor dari fitur lain:** lewat `@/features/<fitur>` (index). Contoh: `import type { Tenant } from "@/features/tenants"`. Pengecualian yang diterima: `@/features/<x>/server` boleh diimpor langsung dari Server Component (contoh: `/search` memakai `features/verification/server` untuk mencocokkan nomor persis). Jika ada ≥3 tempat, pindahkan ke `components/shared` atau `hooks/`.

---

## 5. Aturan dependensi

```mermaid
flowchart TD
  app["app/ (routing)"] --> features
  app --> components
  features --> components
  features --> lib
  features --> contexts
  components --> lib
  contexts --> lib
  api["app/api (server)"] --> libauth["lib/auth, lib/security"]
```

| Lapisan                              | Boleh mengimpor                                                                          |
| ------------------------------------ | ---------------------------------------------------------------------------------------- |
| `lib/`                               | hanya `lib/` dan modul murni `features/auth/roles`, `features/auth/types`                |
| `components/ui`, `components/shared` | `lib/`, `components/ui`                                                                  |
| `components/layout`, `contexts/`     | di atas + `features/auth`, `features/profile` (kerangka aplikasi memang butuh data user) |
| `features/<x>`                       | `lib/`, `components/*`, `contexts/`, `hooks/`, dan fitur lain **lewat index**            |
| `app/**/page.tsx`                    | semuanya (pakai hook + komponen fitur langsung, dan `features/<x>/server`)               |
| `app/api/**`                         | `lib/auth`, `lib/security`, `features/*/types                                            | roles` yang murni |

Dijaga ESLint (`no-restricted-imports`):

- `@/lib/auth/server-auth` hanya boleh diimpor dari `src/app/api/**` (ia memegang service role key).
- `components/ui` dan `components/shared` tidak boleh mengimpor `features`.
- `lib/` tidak boleh mengimpor `features`, `components`, atau `contexts` (kecuali dua modul murni di atas).
- `@/lib/supabase/server` dan `@/features/*/server` tidak boleh diimpor dari `features/**` (kecuali `server.ts` lain), `components/`, `contexts/`, `hooks/`. Hanya dari `src/app/**` dan modul server.

Cek lain: `pnpm find:unused` menampilkan file `src/` yang tidak terjangkau dari halaman/route mana pun.

---

## 6. Penamaan

| Jenis                   | Konvensi                                  | Contoh                                                 |
| ----------------------- | ----------------------------------------- | ------------------------------------------------------ |
| Folder                  | kebab-case                                | `components/shared/`                                   |
| Komponen React, context | `PascalCase.tsx`                          | `TemplateCard.tsx`, `AuthContext.tsx`                  |
| Primitive shadcn        | kebab-case (bawaan shadcn, jangan diubah) | `dropdown-menu.tsx`                                    |
| Hook                    | `useCamelCase.ts`                         | `useTemplatesPage.ts`                                  |
| File data fitur         | huruf kecil                               | `queries.ts`, `mutations.ts`, `service.ts`, `types.ts` |
| Util / lib              | kebab-case.ts                             | `safe-path.ts`                                         |
| Tipe/interface          | `PascalCase`                              | `TemplateLayoutConfig`                                 |
| Konstanta               | `UPPER_SNAKE_CASE`                        | `DASHBOARD_ROLES`                                      |
| Route API               | kebab-case, kata benda                    | `api/tenants/[tenantId]/members`                       |
| Migrasi                 | `<timestamp>_snake_case.sql` (dibuat CLI) | `20261202102034_certificates.sql`                      |

Formatting otomatis: `pnpm format` (Prettier; konfigurasinya di key `prettier` pada [package.json](../package.json)). Editor mengikuti [.editorconfig](../.editorconfig).

---

## 7. Hutang struktur yang diketahui

Daftar lengkap, urutan, dan rencananya ada di [ROADMAP.md](ROADMAP.md) (fase 2–5). Ringkasan:

1. **Halaman dashboard masih client component** dengan data di `useEffect`, dan masih di `(legacy)`. Semua halaman tamu sudah di `(site)`. Fase R5 dan 3.
2. ~~Session di `localStorage`~~: selesai, session di cookie ([ADR 0007](adr/0007-session-in-cookies.md)).
3. **Bahasa di halaman `(legacy)` dipilih di client** setelah hydration. Halaman `(site)` sudah membaca cookie di server.
4. **Nomor sertifikat dihitung di client** (`certificates/service.ts`), rawan bentrok. ROADMAP 5.1.
5. **Peringatan lint** (40) dan **file besar** (`useCertificateGenerate`, `CanvasEditor`, `useConfigurePage`, `text-render`). Batas: komponen ≤300 baris, hook ≤250. ROADMAP 5.2–5.3.
6. **Cache client buatan sendiri** (`lib/cache/*`). Fase 4.
7. **Thumbnail template masih ditulis ke disk lokal** (`public/template/thumbnails`), hilang setiap deploy (rsync `--delete`) dan tidak dibagi antar instance PM2. ROADMAP 5.5.
8. **`lib/debug/positioning-debug.ts`** dipanggil dari `CanvasEditor`. Buang, atau bungkus `process.env.NODE_ENV === "development"`.
9. **Tailwind 3**. Tailwind 4 dimigrasi setelah `(legacy)` dan `globals.css` dihapus (fase R6).
10. **Dua root layout** selama masa transisi: dua set provider dan font, full page load antar keduanya. Hilang di fase R6.
