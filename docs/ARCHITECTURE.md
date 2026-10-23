# Arsitektur & Struktur Folder

Dokumen ini menjelaskan **struktur saat ini**, **struktur target**, aturan dependensi antar lapisan, dan langkah migrasi bertahap. Semua langkah migrasi aman: **URL tidak berubah**.

Rujukan:
- [Next.js — Project Structure](https://nextjs.org/docs/app/getting-started/project-structure): route groups `(group)`, private folder `_folder`, colocation.
- [Next.js — Data Security](https://nextjs.org/docs/app/guides/data-security): Data Access Layer server-only, DTO minimal, otorisasi di setiap entry point.

---

## 1. Prinsip

1. **`app/` = routing.** Folder di `app/` menentukan URL. File `page.tsx` hanya merakit hook + komponen dari `features/`.
2. **Kode dikelompokkan per fitur (domain), bukan per jenis file.** Semua yang dibutuhkan fitur "templates" ada di `src/features/templates/`.
3. **Ketergantungan satu arah:** `app → features → lib`. `lib` tidak mengenal fitur, dan fitur tidak mengimpor `app`.
4. **Server dan client dipisah tegas.** Kode yang memegang service role key hanya hidup di `src/app/api/**`, `src/lib/auth/**`, dan `scripts/**`.
5. **Satu cara untuk satu hal.** Satu client Supabase browser, satu helper auth server, satu util render sertifikat, dan satu file config Next.

---

## 2. Struktur target

```
certify/
├── CLAUDE.md                     # instruksi utama untuk AI/dev (≤ 200 baris)
├── .claude/rules/                # aturan per-area, dimuat otomatis sesuai path
├── docs/                         # dokumentasi pengembang (file ini, dll)
├── migrations/                   # SQL manual, bernomor unik, ada rollback
├── scripts/                      # script maintenance Node (CommonJS)
│   └── sql/                      # query audit SQL (read-only)
├── public/                       # aset statis saja (bukan penyimpanan upload)
├── proxy.ts                      # (Next 16, pengganti middleware.ts) redirect /c/{xid}
├── next.config.js                # SATU-SATUNYA config Next
└── src/
    ├── app/
    │   ├── (public)/             # route group: tanpa login. URL tidak berubah
    │   │   ├── page.tsx          #   /
    │   │   ├── search/  cek/  c/  certificate/  about/  faq/  categories/
    │   │   ├── invite/[token]/   auth/callback/
    │   ├── (dashboard)/          # route group: butuh login + role dashboard
    │   │   ├── layout.tsx        #   guard client: redirect bila bukan owner/manager/staff
    │   │   ├── tenants/  templates/  certificates/  data/  profile/
    │   ├── api/                  # route handlers (lihat .claude/rules/api-routes.md)
    │   ├── layout.tsx  globals.css
    ├── features/
    │   └── <fitur>/
    │       ├── index.ts          # API publik fitur. Fitur lain HANYA impor dari sini
    │       ├── types.ts          # tipe domain
    │       ├── queries.ts        # baca data (client Supabase, tunduk RLS)
    │       ├── mutations.ts      # tulis data
    │       ├── service.ts        # logika domain murni / helper
    │       ├── hooks/            # useXxx (state + efek)
    │       └── components/       # komponen khusus fitur (PascalCase.tsx)
    ├── components/
    │   ├── ui/                   # shadcn primitive (tanpa logika bisnis)
    │   ├── layout/               # header, sidebar, modern-layout, switcher tema/bahasa, avatar
    │   └── shared/               # komponen generik dipakai ≥2 fitur (error boundary, data-table)
    ├── contexts/                 # Auth, Language, Theme, Modal
    ├── hooks/                    # hook generik lintas fitur (use-debounce, use-mobile)
    ├── lib/
    │   ├── auth/server-auth.ts   # requireUser/requireRole/requireTenantAccess/getSupabaseAdmin (server)
    │   ├── api/auth-fetch.ts     # fetch + Bearer token (client)
    │   ├── security/             # safe-path, html escape
    │   ├── supabase/client.ts    # SATU-SATUNYA client browser
    │   ├── render/               # engine render sertifikat ke canvas
    │   ├── utils/                # util murni tanpa React/Supabase
    │   └── constants/  image/
    └── types/                    # tipe lintas fitur (template-layout, rich-text)
```

### Daftar fitur target

| Fitur | Isi | Asal (saat ini) |
|---|---|---|
| `auth` | login, role, `roles.ts`, login modal hooks | `features/auth` + `lib/supabase/users.ts` |
| `profile` | profil, avatar | `features/profile` + `hooks/use-profile.ts` |
| `tenants` | daftar, detail, anggota, undangan | `features/tenants` + `features/tenant-detail` (gabung) |
| `templates` | CRUD template + editor `configure/` | `features/templates` + `lib/supabase/template-optimization.ts` |
| `members` | data peserta + import Excel | `features/members` |
| `certificates` | daftar, generate (quick/wizard), ekspor, email | `features/certificates` + `components/certificate/**` (pindah ke `features/certificates/components/generate/`) |
| `verification` | halaman publik verifikasi + detail | `features/cek` + `features/certificate-detail` (gabung, logikanya sama) |
| `search` | pencarian publik + hero | `features/search` + `components/hero/**` + `components/hero-section.tsx` |

---

## 3. Aturan dependensi

```mermaid
flowchart TD
  app["src/app (routing)"] --> features
  app --> components
  features["src/features/*"] --> components["src/components/{ui,layout,shared}"]
  features --> lib["src/lib/*"]
  features --> contexts
  components --> lib
  contexts --> lib
  api["src/app/api/** (server)"] --> libauth["src/lib/auth (server-only)"]
  api --> features_svc["features/*/service.ts, types.ts (murni)"]
```

| Boleh mengimpor → | `lib` | `components/ui` | `components/layout,shared` | `contexts` | `features/x` (index) | `app` |
|---|---|---|---|---|---|---|
| `lib` | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `components/ui` | ✅ (`lib/utils`) | ✅ | ❌ | ❌ | ❌ | ❌ |
| `components/layout,shared` | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ |
| `features/*` | ✅ | ✅ | ✅ | ✅ | ✅ (hanya via `index.ts`) | ❌ |
| `app/**/page.tsx` | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ |
| `app/api/**` | ✅ (`lib/auth`, `lib/security`) | ❌ | ❌ | ❌ | hanya `types.ts`/`service.ts` murni | ❌ |

Aturan server/client:
- File di `src/lib/auth/` dan helper server lain diawali `import "server-only";` (setelah paket `server-only` dipasang), sehingga build gagal bila tidak sengaja diimpor dari client.
- `features/*/queries.ts` dan `mutations.ts` memakai `supabaseClient` (browser). File-file ini **tidak boleh** diimpor dari `app/api/**`.
- Fungsi murni (`service.ts`, `lib/utils/**`) boleh dipakai di kedua sisi asalkan tidak mengimpor Supabase/React.

---

## 4. Penamaan

| Jenis | Konvensi | Contoh |
|---|---|---|
| Folder | kebab-case | `tenant-detail/`, `language-context/` |
| Komponen fitur | PascalCase.tsx | `TemplateCard.tsx` |
| Primitive shadcn | kebab-case.tsx (bawaan shadcn) | `dropdown-menu.tsx` |
| Hook | `useCamelCase.ts` | `useTemplatesPage.ts` |
| Util / lib | kebab-case.ts | `safe-path.ts` |
| Route API | kebab-case, kata benda | `api/tenants/[tenantId]/members/route.ts` |
| Migrasi | `NNN_snake_case.sql` | `009_security_rls_hardening.sql` |
| Konstanta | `UPPER_SNAKE_CASE` | `DASHBOARD_ROLES` |

Folder `src/components/` saat ini mencampur kebab-case (`modern-header.tsx`) dan PascalCase (`certificate/QuickGenerateModal.tsx`). Saat memindahkan file ke `components/layout/` atau `features/*/components/`, ikuti tabel di atas.

---

## 5. Rencana migrasi struktur (bertahap)

Kerjakan **setelah** fase keamanan (`docs/SECURITY_REMEDIATION_PLAN.md`) selesai, dan **setelah** pembersihan file mati (`docs/CLEANUP_PLAN.md`). Satu langkah = satu PR. Setiap langkah: `npm run build` + klik semua halaman terkait.

1. **Hapus barrel `@deprecated` di `src/lib/supabase/`** (`auth.ts`, `certificates.ts`, `members.ts`, `templates.ts`, `tenants.ts`).
   - Ganti setiap `@/lib/supabase/<x>` menjadi `@/features/<x>` (≈76 file pengimpor).
   - `users.ts` pindah ke `features/auth/`, `photo-storage.ts` ke fitur pemakainya, dan `template-optimization.ts` ke `features/templates/`.
   - Hasil akhir: `src/lib/supabase/` hanya berisi `client.ts`.
2. **Route groups**: buat `src/app/(public)/` dan `src/app/(dashboard)/`, lalu `git mv` folder halaman ke dalamnya. URL tidak berubah. Tambahkan `(dashboard)/layout.tsx` berisi guard client yang menampilkan halaman "Tidak punya akses" untuk role selain owner/manager/staff. Guard ini menggantikan cek role yang tersebar di tiap halaman (contoh: `data/page.tsx:58`).
3. **`components/` dirapikan**: header, sidebar, layout, switcher, dan avatar dipindah ke `components/layout/`. Error boundary dan data-table ke `components/shared/`. `components/certificate/**` ke `features/certificates/components/generate/`. `components/hero/**` + `hero-section.tsx` ke `features/search/components/`. `components/editor/` ke `features/templates/components/editor/`.
4. **Gabung fitur kembar**:
   - `cek` + `certificate-detail` → `verification`. Keduanya memanggil `getCertificateByNumber` dan menampilkan detail yang sama. Halaman `/certificate/[no]` cukup me-redirect ke `/cek/[no]`.
   - `tenant-detail` → `tenants`.
5. **`middleware.ts` → `proxy.ts`** (konvensi Next 16). Jalankan codemod resmi dari [panduan upgrade Next 16](https://nextjs.org/docs/app/guides/upgrading/version-16). Isinya tetap hanya redirect `/c/{xid}`, **bukan** untuk auth.
6. **Satu engine render**: `lib/render/certificate-render.ts` dipertahankan. `certificate-render-fixed.ts`, `utils/simple-certificate-render.ts`, dan `utils/unified-positioning.ts` dihapus jika tidak terpakai (lihat CLEANUP_PLAN).

Gunakan `git mv` (bukan hapus + buat) agar riwayat file terjaga. Setelah memindahkan, cari sisa import lama dengan `grep -rn "<path lama>" src`.

---

## 6. Arah jangka panjang (bukan sekarang)

- **Session di cookie dengan `@supabase/ssr`.** Saat ini session ada di `localStorage`, sehingga server component dan `proxy.ts` tidak tahu siapa user. Dengan cookie, otorisasi bisa dipindah ke Data Access Layer server-only (pola yang direkomendasikan Next.js) dan halaman dashboard bisa dicek di server.
- **Nomor sertifikat di database** (sequence / fungsi `generate_certificate_no()`), agar tidak bentrok saat generate bersamaan.
- **Test otomatis**: Vitest untuk util murni (`variable-parser`, `excel-mapping`, `safe-path`) dan Playwright untuk alur generate → verifikasi.
- **Matikan `ignoreBuildErrors`** setelah error TypeScript dibereskan.
