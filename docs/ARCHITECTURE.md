# Arsitektur & Struktur Folder

Dokumen ini menjelaskan **struktur yang berlaku sekarang**, di mana menaruh kode baru, dan aturan dependensi antar lapisan. Sebagian aturan dijaga otomatis oleh ESLint ([eslint.config.mjs](../eslint.config.mjs)).

Rujukan: [Next.js — Project Structure](https://nextjs.org/docs/app/getting-started/project-structure) (route groups, colocation) dan [Next.js — Data Security](https://nextjs.org/docs/app/guides/data-security).

---

## 1. Prinsip

1. **`app/` hanya untuk routing.** Folder di `app/` menentukan URL. File `page.tsx` tipis: memanggil satu hook halaman dan merakit komponen dari `features/`.
2. **Kode dikelompokkan per fitur (domain)**, bukan per jenis file. Semua yang dibutuhkan fitur "templates" ada di `src/features/templates/`.
3. **Ketergantungan satu arah:** `app → features → components/lib`. Lapisan bawah tidak mengenal lapisan atas.
4. **Server dan client dipisah tegas.** Service role key hanya hidup di `src/app/api/**`, `src/lib/auth/server-auth.ts`, dan `scripts/`.
5. **Satu cara untuk satu hal.** Satu client Supabase browser, satu helper auth server, satu engine render sertifikat, satu file config Next.

---

## 2. Struktur sekarang

```
certify/
├── CLAUDE.md  README.md  CONTRIBUTING.md
├── docs/                    # dokumentasi pengembang
├── .claude/rules/           # aturan per-area untuk AI assistant (dan bacaan bagus untuk manusia)
├── migrations/              # SQL skema database, bernomor, dijalankan manual
├── scripts/                 # alat bantu Node (admin, storage, migrations, dev, sql) + README
├── public/                  # aset statis: favicon, logo, icons/ (PWA), sw.js, offline.html
└── src/
    ├── proxy.ts             # redirect /c/{xid} (bukan lapisan otorisasi)
    ├── app/
    │   ├── layout.tsx  globals.css
    │   ├── (public)/        # tanpa login: /, search, cek, certificate, c, about, faq, categories, invite, auth
    │   ├── (dashboard)/     # butuh login: tenants, templates, certificates, data, profile
    │   └── api/             # route handler (endpoint publik di internet)
    ├── features/            # logika per fitur (lihat bagian 4)
    │   ├── auth/  profile/  tenants/  members/  templates/
    │   └── certificates/  search/  verification/
    ├── components/
    │   ├── ui/              # primitive shadcn (button, dialog, ...), tanpa logika bisnis
    │   ├── layout/          # kerangka aplikasi: header, sidebar, avatar, switcher tema/bahasa
    │   └── shared/          # komponen generik: ErrorBoundary, ConfirmToast
    ├── contexts/            # AuthContext, ThemeContext, ModalContext, language/ (+ terjemahan id/en)
    ├── hooks/               # hook generik lintas fitur (useDebounce)
    ├── lib/
    │   ├── auth/            # server-auth.ts (guard API; SERVER ONLY)
    │   ├── api/             # authFetch (client)
    │   ├── security/        # safe-path, escapeHtml
    │   ├── supabase/        # client.ts (satu-satunya client browser)
    │   ├── render/          # engine render sertifikat ke canvas
    │   ├── utils/           # util murni: cn, variable-parser, excel-mapping, qr-code, xid, ...
    │   ├── cache/  constants/  debug/
    └── types/               # tipe lintas fitur (template-layout, rich-text, ...)
```

> Route group `(public)` / `(dashboard)` **tidak muncul di URL**. Fungsinya hanya mengelompokkan folder. Cek akses tetap dilakukan di tiap halaman/hook dan di API + RLS, bukan oleh nama folder.

---

## 3. Mau menaruh kode baru? Lihat tabel ini

| Saya menulis… | Taruh di |
|---|---|
| Halaman baru | `src/app/(public)/<url>/page.tsx` atau `(dashboard)/<url>/page.tsx`. Logikanya di `features/<fitur>/hooks/use<Nama>Page.ts` |
| Endpoint API | `src/app/api/<kata-benda>/route.ts` (ikuti [.claude/rules/api-routes.md](../.claude/rules/api-routes.md)) |
| Komponen khusus satu fitur | `features/<fitur>/components/<Nama>.tsx` |
| Komponen yang dipakai ≥2 fitur, tanpa logika bisnis | `components/shared/<Nama>.tsx` |
| Bagian kerangka aplikasi (header, sidebar, menu) | `components/layout/<Nama>.tsx` |
| Button/dialog/input generik | `components/ui/` (tambah lewat `npx shadcn@latest add <nama>`, jangan tulis tangan) |
| Hook state/efek/fetch milik satu fitur | `features/<fitur>/hooks/use<Nama>.ts` |
| Hook generik (debounce, media query) | `src/hooks/use<Nama>.ts` |
| Query baca ke Supabase dari browser | `features/<fitur>/queries.ts` |
| Tulis/ubah/hapus data dari browser | `features/<fitur>/mutations.ts` |
| Logika domain murni (hitung, format, nomor) | `features/<fitur>/service.ts` |
| Tipe data fitur | `features/<fitur>/types.ts` |
| Fungsi murni tanpa React/Supabase, dipakai banyak fitur | `lib/utils/<nama>.ts` |
| Konstanta | `lib/constants/<nama>.ts` |
| Tipe yang dipakai banyak fitur (layout template, rich text) | `src/types/<nama>.ts` |
| Teks UI | `contexts/language/translations/id.ts` **dan** `en.ts` |
| Script maintenance | `scripts/<admin|storage|migrations|dev>/` (lihat [scripts/README.md](../scripts/README.md)) |
| Perubahan skema database | `migrations/NNN_deskripsi.sql` (lihat [DATABASE.md](DATABASE.md)) |
| Fitur baru yang besar | folder baru `features/<nama>/` dengan anatomi bagian 4 |

---

## 4. Anatomi sebuah fitur

```
features/<fitur>/
├── index.ts          # API publik: tipe + fungsi data yang boleh dipakai fitur lain
├── types.ts          # tipe domain
├── queries.ts        # baca data (supabaseClient, tunduk RLS)
├── mutations.ts      # tulis data
├── service.ts        # logika domain / helper
├── hooks/            # useXxxPage (untuk page.tsx), useXxx (pemakaian ulang)
└── components/       # komponen fitur (PascalCase.tsx), boleh bersubfolder per alur
```

Tidak semua fitur punya semua file. `search` dan `verification` hanya berisi hooks + components karena datanya diambil lewat fungsi `certificates`.

| Fitur | Tanggung jawab |
|---|---|
| `auth` | login/daftar, role (`roles.ts`), `LoginModal` |
| `profile` | profil pengguna, crop avatar |
| `tenants` | organisasi, anggota, undangan, halaman detail tenant |
| `members` | data peserta + import Excel |
| `templates` | CRUD template, editor layout (`configure/`), editor rich text (`editor/`) |
| `certificates` | daftar sertifikat, generate (Quick & Wizard di `components/generate/`), ekspor, email |
| `search` | pencarian publik di beranda (`HeroSection`) dan halaman `/search` |
| `verification` | halaman publik `/cek/...` dan `/certificate/...` |

**Mengimpor dari fitur lain:** lewat `@/features/<fitur>` (index). Contoh: `import type { Tenant } from "@/features/tenants"`. Pengecualian yang diterima: hook/komponen fitur lain boleh diimpor dengan path langsung bila memang dipakai bersama (saat ini hanya `useCertificateExport` dan `useCertificateEmail`, dipakai `search`). Jika ada ≥3 tempat, pindahkan ke `components/shared` atau `hooks/`.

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

| Lapisan | Boleh mengimpor |
|---|---|
| `lib/` | hanya `lib/` dan modul murni `features/auth/roles`, `features/auth/types` |
| `components/ui`, `components/shared` | `lib/`, `components/ui` |
| `components/layout`, `contexts/` | di atas + `features/auth`, `features/profile` (kerangka aplikasi memang butuh data user) |
| `features/<x>` | `lib/`, `components/*`, `contexts/`, `hooks/`, dan fitur lain **lewat index** |
| `app/**/page.tsx` | semuanya (pakai hook + komponen fitur langsung) |
| `app/api/**` | `lib/auth`, `lib/security`, `features/*/types|roles` yang murni |

Dijaga ESLint (`no-restricted-imports`):
- `@/lib/auth/server-auth` hanya boleh diimpor dari `src/app/api/**` (ia memegang service role key).
- `components/ui` dan `components/shared` tidak boleh mengimpor `features`.
- `lib/` tidak boleh mengimpor `features`, `components`, atau `contexts` (kecuali dua modul murni di atas).

Cek lain: `npm run find:unused` menampilkan file `src/` yang tidak terjangkau dari halaman/route mana pun.

---

## 6. Penamaan

| Jenis | Konvensi | Contoh |
|---|---|---|
| Folder | kebab-case | `components/shared/` |
| Komponen React, context | `PascalCase.tsx` | `TemplateCard.tsx`, `AuthContext.tsx` |
| Primitive shadcn | kebab-case (bawaan shadcn, jangan diubah) | `dropdown-menu.tsx` |
| Hook | `useCamelCase.ts` | `useTemplatesPage.ts` |
| File data fitur | huruf kecil | `queries.ts`, `mutations.ts`, `service.ts`, `types.ts` |
| Util / lib | kebab-case.ts | `safe-path.ts` |
| Tipe/interface | `PascalCase` | `TemplateLayoutConfig` |
| Konstanta | `UPPER_SNAKE_CASE` | `DASHBOARD_ROLES` |
| Route API | kebab-case, kata benda | `api/tenants/[tenantId]/members` |
| Migrasi | `NNN_snake_case.sql` | `009_security_rls_hardening.sql` |

Formatting otomatis: `npm run format` (Prettier, [.prettierrc.json](../.prettierrc.json)). Editor mengikuti [.editorconfig](../.editorconfig).

---

## 7. Hutang struktur yang diketahui

Belum dikerjakan, urut dari yang paling bermanfaat:

1. **File besar** (pecah bila disentuh): `certificates/hooks/useCertificateGenerate.ts` (862 baris), `templates/components/configure/CanvasEditor.tsx` (771), `search/hooks/useSearchCore.ts` (624), `templates/hooks/useConfigurePage.ts` (621), `lib/render/utils/text-render.ts` (520). Batas yang disepakati: komponen ≤300 baris, hook ≤250.
2. **Peringatan lint** (86): hook yang memanggil `setState` di dalam efek, `any`, variabel tak terpakai. Perbaiki bertahap, lalu naikkan aturannya kembali ke `error` di `eslint.config.mjs`.
3. **Session di `localStorage`**, bukan cookie, sehingga server tidak tahu siapa user di Server Component. Pindah ke `@supabase/ssr` bila ingin otorisasi di server component.
4. **Nomor sertifikat dihitung di client** (`certificates/service.ts`), rawan bentrok saat generate bersamaan. Pindahkan ke fungsi database.
5. **`lib/debug/positioning-debug.ts`** dipanggil dari `CanvasEditor`. Sebaiknya dibuang atau dibungkus `process.env.NODE_ENV === "development"`.
6. **Thumbnail template masih ditulis ke disk lokal** (`public/template/thumbnails`) oleh `generate-single-thumbnail` dan `regenerate-thumbnails`. Keputusan proyek: semua file di Supabase Storage. Pindahkan ke bucket `templates`. Sampai itu selesai, hasilnya hilang setiap deploy (rsync `--delete`) dan tidak dibagi antar instance PM2 cluster.
7. **Tailwind 3 dipakai, Tailwind 4 sudah tersedia.** Blok `@theme inline` (sintaks Tailwind 4) sudah dibuang dari `globals.css` karena diabaikan Tailwind 3 dan membanjiri terminal dengan peringatan. Migrasi ke Tailwind 4 bisa dikerjakan terpisah dan sekaligus menutup advisory dev-dependency.
