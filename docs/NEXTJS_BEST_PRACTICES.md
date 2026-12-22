# Pedoman Next.js 16 untuk Certify

Dokumen ini menerjemahkan best practice Next.js 16 ke kondisi nyata Certify. Rujukan utama selalu **dokumentasi yang ikut terpasang** di `node_modules/next/dist/docs/` (versi persis yang dipakai proyek). Kalau dokumen ini dan docs bawaan berbeda, docs bawaan yang benar; perbarui dokumen ini.

| Topik                       | Docs bawaan                                                                                                    |
| --------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Server & Client Components  | `01-app/01-getting-started/05-server-and-client-components.md`                                                 |
| Data security / DAL         | `01-app/02-guides/data-security.md`                                                                            |
| Metadata & OG               | `01-app/01-getting-started/14-metadata-and-og-images.md`, `03-api-reference/04-functions/generate-metadata.md` |
| Error / not-found / loading | `03-api-reference/03-file-conventions/{error,not-found,loading}.md`                                            |
| Caching                     | `01-app/01-getting-started/08-caching.md`, `09-revalidating.md`, `02-guides/migrating-to-cache-components.md`  |
| Upgrade 16                  | `01-app/02-guides/upgrading/version-16.md`                                                                     |
| Agen AI & MCP               | `01-app/02-guides/{ai-agents,mcp}.md`                                                                          |

---

## 1. Kondisi saat ini (Desember 2026)

| Aspek                                                                                  | Status                                                                                                                                           |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Halaman tamu (`/`, `/about`, `/faq`, `/search`, `/cek`, `/c/redirect`)                 | **Server Component** di `(site)/(main)`, island client kecil (aksi unduh, menu)                                                                  |
| Halaman auth (`/masuk`, `/daftar`, lupa/atur ulang sandi, `/auth/callback`, `/invite`) | `page.tsx` server (metadata, `searchParams`) + form client di `features/auth`                                                                    |
| Dashboard                                                                                  | Seluruhnya di `(site)/(app)` (`/dashboard`, `/account`, `/my-certificates`, `/org/[org]/…`) sebagai Server Component                                             |
| Auth                                                                                       | Session di cookie ([ADR 0007](adr/0007-session-in-cookies.md)). Halaman/Action memakai `lib/auth/session.ts`; API tetap `Authorization: Bearer`                   |
| i18n                                                                                       | Bahasa dipilih dari cookie `ecert-language` (`getLanguage()` / `getT()` di server, `LanguageProvider` di client)                                                  |
| Caching                                                                                    | `React.cache()` di DAL server; cache client lama `lib/cache/` sudah dihapus                                                                                       |
| Tipe                                                                                   | `strict`, `typedRoutes`, build gagal bila ada error tipe                                                                                         |

Langkah berikutnya: [ROADMAP.md](ROADMAP.md).

---

## 2. Server Component dulu, client seperlunya

**Aturan:** setiap `page.tsx` dan `layout.tsx` baru adalah Server Component. `"use client"` hanya ditaruh di komponen daun yang butuh `useState`, `useEffect`, event handler, API browser (`window`, `localStorage`), atau context client (`useLanguage`, `useAuth`).

Pola standar halaman yang menampilkan data:

```tsx
// src/app/(site)/(main)/cek/[...certificate_no]/page.tsx — Server Component (disederhanakan)
import { notFound } from "next/navigation";
import { getPublicCertificate } from "@/features/verification/server";
import { CekView } from "@/features/verification/components/CekView";

export default async function CekPage({ params }: PageProps<"/cek/[...certificate_no]">) {
  const { certificate_no } = await params;
  const certificate = await getPublicCertificate(certificate_no.join("/"));
  if (!certificate) notFound();
  return <CekView certificate={certificate} />; // "use client" di dalam CekView
}
```

- Props dari server ke client harus **serializable** (objek biasa, string, angka, array; bukan fungsi, `Date` dikirim sebagai string).
- Kirim hanya field yang dibutuhkan view. Untuk data publik, kolomnya dibatasi di query (`CERT_SELECT_PUBLIC`).
- Provider di root layout (`ThemeProvider`, `LanguageProvider`, `AuthProvider`, `ModalProvider`) adalah client component, tetapi **tidak** membuat anak-anaknya menjadi client. Server Component tetap bisa dirender di dalamnya sebagai `children`.

Resep konversi langkah demi langkah: skill `/server-page` ([.claude/skills/server-page/SKILL.md](../.claude/skills/server-page/SKILL.md)).

## 3. Data Access Layer (DAL)

Mengikuti panduan _Data Security_ Next.js: akses data server dipusatkan di modul khusus server.

| File                          | Isi                                                                | Siapa yang boleh mengimpor                                                  |
| ----------------------------- | ------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| `src/lib/supabase/server.ts`  | `createPublicServerClient()`: anon key, tanpa session, tunduk RLS  | modul server saja                                                           |
| `src/features/<x>/server.ts`  | fungsi baca data fitur untuk Server Component, dibungkus `cache()` | `page.tsx`, `layout.tsx`, `generateMetadata`, `route.ts`, modul server lain |
| `src/lib/auth/server-auth.ts` | guard API + `getSupabaseAdmin()` (service role)                    | **hanya** `src/app/api/**`                                                  |

Aturan:

1. Baris pertama: `import "server-only";`. Build gagal kalau modul ini tertarik ke bundle client. ESLint juga menolaknya lebih awal.
2. Bungkus fungsi dengan `cache()` dari `react` supaya `generateMetadata` dan `page` berbagi satu query per request.
3. **Jangan** re-export `server.ts` dari `index.ts` fitur (index dipakai client).
4. Kolom select yang dipakai bersama client dan server ditaruh di modul murni (contoh: `features/certificates/selects.ts`), bukan diimpor dari `queries.ts` (yang menarik client browser).
5. Kembalikan data seminimal mungkin (DTO). Jangan kirim kolom pribadi `members` ke halaman publik.
6. Service role **tidak** dipakai di Server Component. Kalau suatu halaman butuh data yang tidak boleh dibaca anon, itu tanda perlu session cookie (ROADMAP fase 3), bukan alasan memakai service role.

## 4. Async request API

Di Next.js 16, `params`, `searchParams`, `cookies()`, `headers()`, dan `draftMode()` **hanya** tersedia sebagai Promise.

```tsx
export default async function Page({ params, searchParams }: PageProps<"/tenants/[tenantId]">) {
  const { tenantId } = await params;
  const query = await searchParams;
}
```

- `PageProps<"…">`, `LayoutProps<"…">`, dan `RouteContext<"…">` adalah helper global hasil `next typegen` (dijalankan otomatis oleh `pnpm typecheck`, `next dev`, `next build`).
- Di client component, gunakan `useParams()` / `useSearchParams()`. Komponen yang memakai `useSearchParams()` dibungkus `<Suspense>`.

## 5. Metadata & SEO

- Judul halaman: `export const metadata` (statis) atau `generateMetadata` (dinamis). Template judul dan `metadataBase` ada di root layout masing-masing (`src/app/(site)/layout.tsx`: `%s | Certify`, teks lewat `getT()`). `metadataBase` berasal dari `NEXT_PUBLIC_APP_URL` lewat `getSiteUrl()`.
- **Dilarang** mengatur `document.title` (apalagi berulang dengan `setTimeout`). Sisa kode lama di halaman dashboard dibersihkan bertahap.
- Halaman yang menampilkan data orang (`/cek`, `/certificate`): `robots: { index: false, follow: false }`. Jangan masukkan ke `robots.txt` Disallow, karena URL yang di-_disallow_ masih bisa terindeks dari tautan luar dan crawler tidak pernah melihat `noindex`.
- `src/app/robots.ts` dan `src/app/sitemap.ts` hanya memuat halaman publik statis.
- `viewport` / `themeColor` lewat `export const viewport`, bukan di `metadata`.

## 6. Error, not-found, loading

| File                                                        | Kapan dipakai                                                                | Catatan                                                                                                      |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `app/global-not-found.tsx`                                  | URL yang tidak cocok dengan rute mana pun (wajib karena ada dua root layout) | Membawa `<html>`, font, dan `site.css` sendiri                                                               |
| `(site)/(main)/not-found.tsx`, `(site)/(app)/not-found.tsx` | `notFound()` di dalam grup itu                                                                                                 | `StatusMessage`                                                                                              |
| `app/<segmen>/not-found.tsx`                                | 404 khusus segmen                                                                                                              | Contoh: `verify/[...certificate_no]/not-found.tsx`                                                           |
| `(site)/(main)/error.tsx`, `(site)/(app)/error.tsx`         | Error runtime di segmen (keduanya memakai `SegmentErrorView`)                                                                  | Wajib `"use client"`; props `{ error, retry }`. Menampilkan `error.digest` dan memakai `retry()`             |
| `app/global-error.tsx`                                      | Root layout gagal                                                            | Merender `<html>`/`<body>` sendiri, tanpa provider/CSS global                                                |
| `loading.tsx`                                               | Rute lambat yang **tidak** perlu status 404 asli                             | Membuat Suspense boundary, sehingga respons langsung 200 dan `notFound()` setelahnya tetap 200 (+ `noindex`) |

`error.message` dari Server Component di production disamarkan; tampilkan `error.digest` untuk dicocokkan dengan log server.

## 7. Navigasi & rute bertipe

- `typedRoutes: true`: `<Link href>` dan `router.push()` dicek terhadap rute yang benar-benar ada. Tipe `Route` diimpor dari `"next"`.
- String dinamis yang sudah divalidasi (contoh: parameter `next` di `/auth/callback`) boleh `as Route`, dengan komentar alasannya.
- Redirect di server: `redirect()` (307) atau `permanentRedirect()` (308) dari `next/navigation`. Di proxy: `NextResponse.redirect`.
- `src/proxy.ts` (pengganti `middleware`) selalu berjalan di Node.js, satu fungsi per file. Ia **bukan** lapisan otorisasi; cek akses tetap di route handler / DAL / RLS.

## 8. Mutasi: Route Handler vs Server Action

Mutasi dashboard baru memakai **Server Actions** di `features/<x>/actions.ts`. Route Handler (`src/app/api/**`) + `authFetch` tetap dipakai untuk unggahan besar, email, dan klien lain. Aturan untuk keduanya sama:

1. Cek auth di baris pertama (helper `server-auth`).
2. Validasi input dengan `zod`.
3. Ambil `tenant_id` objek dari DB, lalu cek keanggotaan (IDOR).
4. Kembalikan field minimal, error umum.

Di Server Action, langkah 1 adalah `getViewer()`/`requireOrganization()` dari `src/lib/auth/session.ts`, lalu peran di organisasi diperiksa sebelum menulis. Server Action adalah endpoint POST publik, jadi **tidak** cukup dilindungi oleh `proxy.ts`, oleh layout, atau oleh tombol yang disembunyikan.

## 9. Caching

- Belum memakai Cache Components (`cacheComponents: true`). Rute dengan data dinamis dirender per request (ƒ), sedangkan halaman tanpa data diprerender statis (○). Lihat output `pnpm build`.
- Jangan menambah layer cache client baru (lihat CODING_STANDARDS §4). `lib/cache/*` adalah warisan dan akan dibuang di fase 4.
- Saat mengadopsi Cache Components: `"use cache"` + `cacheLife` eksplisit + `cacheTag`. Invalidasi dengan `revalidateTag(tag, "max")` (dua argumen, wajib di 16) atau `updateTag()` di Server Action. Segment config `dynamic` / `revalidate` / `fetchCache` / `runtime` harus dihapus dulu (contoh: `api/send-certificate`, `api/generate-single-thumbnail`). Detail: ROADMAP fase 4.

## 10. Gambar & font

- `next/image` untuk gambar UI, dengan `width`/`height` atau `fill` + `sizes`. Host remote harus ada di `images.remotePatterns` (`next.config.js`).
- Default Next 16: gambar dari IP lokal/privat diblokir optimizer. **Jangan** mengaktifkan `dangerouslyAllowLocalIP` (lihat SECURITY.md).
- Canvas renderer (`lib/render/`) boleh memakai `Image`/`<img>` mentah karena butuh piksel.
- Font lewat `next/font/google` di root layout (sudah: Inter, Poppins).

## 11. Hal yang deprecated / dihapus di 16

| Lama                                 | Sekarang                                              |
| ------------------------------------ | ----------------------------------------------------- |
| `middleware.ts`                      | `proxy.ts` (`export function proxy`)                  |
| `next lint`                          | `eslint` langsung (flat config, `eslint-config-next`) |
| `--turbopack`                        | Turbopack default untuk `dev` dan `build`             |
| `params` sinkron                     | `await params`                                        |
| `revalidateTag(tag)`                 | `revalidateTag(tag, "max")` atau `updateTag(tag)`     |
| `unstable_cache`, `unstable_noStore` | `"use cache"`, `connection()`                         |
| `experimental.ppr`, `dynamicIO`      | `cacheComponents` (+ `partialPrefetching`)            |
| `experimental.typedRoutes`           | `typedRoutes`                                         |
| Edge runtime                         | Node.js runtime                                       |
| `error.js` `reset()`                 | `retry()`                                             |

## 12. Alat bantu agen AI

- `AGENTS.md` berisi blok yang dikelola `next dev` (menunjuk ke docs bawaan). Jangan dihapus; `CLAUDE.md` mengimpornya.
- `.mcp.json` mendaftarkan `next-devtools-mcp`: saat `pnpm dev` berjalan, agen bisa memanggil `get_errors`, `get_routes`, `get_compilation_issues`, dan `get_logs`. Lihat [MCP.md §9](MCP.md#9-nextjs-devtools-mcp-dev-server).
- Skill resmi Next.js (`next-dev-loop`, `next-cache-components-adoption`, dll.) **tidak** di-vendor ke repo. Alasannya di [ADR 0005](adr/0005-official-nextjs-skills-not-vendored.md).
