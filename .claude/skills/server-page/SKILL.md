---
name: server-page
description: Convert a Certify page from a client component that fetches in useEffect into a Next.js 16 Server Component with a client island, a server DAL function, generateMetadata, and notFound()/redirect(). Use when creating a new page, converting an existing "use client" page.tsx, removing document.title, or adding SEO/metadata to a route.
---

# /server-page — halaman server-first

**Halaman baru dan halaman yang didesain ulang tinggal di `src/app/(site)/`** dan mengikuti `docs/DESIGN_SYSTEM.md` + `.claude/rules/site-design.md`. Halaman di `(legacy)` hanya contoh pola data, **bukan** contoh tampilan.

Contoh yang sudah jadi:
- Desain baru (tampilan + teks server): `src/app/(site)/(main)/page.tsx` + `features/marketing/components/landing/*` (section Server Component dengan `getT()`, island kecil `SpecimenShowcase`, data di `content.ts`).
- Data dari DAL + `notFound()`: `src/app/(site)/(main)/cek/[...certificate_no]/page.tsx` + `features/verification/server.ts` + `components/CertificateCheck.tsx` (server) dengan island `CertificateActions`.
- Data dari `searchParams` + `redirect()`: `src/app/(site)/(main)/search/page.tsx` + `features/search/server.ts`.

## Memindah halaman dari `(legacy)` ke `(site)`

1. `git mv "src/app/(legacy)/(dashboard)/<rute>" "src/app/(site)/<grup>/<rute>"` (URL tetap). Halaman tamu memakai `(main)`, form akun memakai `(auth)`.
2. Ganti tampilan dengan token dan komponen `components/site/*`. Jangan membawa kelas `bg-gray-*`, `dark:`, `gradient-primary`, framer-motion, atau `safeT`.
3. Teks lewat `getT()` di server. Island client menerima teks sebagai props atau memakai `useLanguage().t`.
4. `pnpm find:unused`, lalu hapus komponen lama yang tidak terpakai lagi.
5. Tambah `e2e/<halaman>.spec.ts` dengan axe di mode terang dan gelap.

Sebelum mulai, baca `node_modules/next/dist/docs/01-app/01-getting-started/05-server-and-client-components.md` dan `docs/NEXTJS_BEST_PRACTICES.md` §2–6.

## 0. Cek kelayakan

| Halaman butuh… | Bisa server sekarang? |
|---|---|
| Data publik (anon + RLS) | Ya |
| Hanya teks/terjemahan statis | Ya. Di `(site)`: `const t = await getT()` (halaman jadi dinamis karena membaca cookie bahasa) |
| Data milik user login / session | **Belum**, session masih di localStorage (ADR 0004). Cukup tambah `metadata` lewat page server tipis |

## 1. DAL server

Di `src/features/<fitur>/server.ts`:

```ts
import "server-only";
import { cache } from "react";
import { createPublicServerClient } from "@/lib/supabase/server";

export const getThing = cache(async (id: string): Promise<Thing | null> => {
  const { data, error } = await createPublicServerClient()
    .from("things").select(THING_SELECT_PUBLIC).eq("id", id).maybeSingle<Thing>();
  if (error) throw new Error(`Failed to fetch thing: ${error.message}`);
  return data ?? null;
});
```

Samakan query dengan versi browser di `queries.ts` (kolom, filter `is_public`, penanganan `PGRST116`). Kolom select → modul murni (`selects.ts`), jangan impor `queries.ts`.

## 2. Client island

Pindahkan JSX + interaksi dari `page.tsx` lama ke `features/<fitur>/components/<Nama>View.tsx` (`"use client"`), dengan props data dari server:

```tsx
interface ThingViewProps { thing: Thing }
export function ThingView({ thing }: ThingViewProps) { const { ... } = useThingPage(thing); ... }
```

Ubah hook halaman: **terima data sebagai argumen**, lalu buang `useParams`, `useState` loading/notFound, fetch di `useEffect`, dan efek `document.title`. Pertahankan aksi browser (unduh, bagikan, toast).

## 3. page.tsx server

```tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";

type Props = PageProps<"/things/[id]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const thing = await getThing(id);           // cache(): tidak query dua kali
  if (!thing) return { title: "Not Found", robots: { index: false } };
  return { title: thing.name /*, robots: { index: false } bila berisi data orang */ };
}

export default async function ThingPage({ params }: Props) {
  const { id } = await params;
  const thing = await getThing(id);
  if (!thing) notFound();
  return <ThingView thing={thing} />;
}
```

- Tidak ada `"use client"` di file ini.
- 404 khusus segmen → `not-found.tsx` di folder yang sama. Komponen not-found yang butuh router → `useRouter()` di dalamnya (not-found tidak menerima props).
- **Jangan** menambah `loading.tsx` bila rute harus mengembalikan 404 asli.
- Redirect → `redirect("/tujuan")`.

## 4. Bersihkan

- Komponen loading/not-found lama yang tidak terpakai → hapus (`pnpm find:unused`).
- Teks baru → `id.ts` + `en.ts`.
- Bila halaman masuk sitemap publik → `src/app/sitemap.ts`.

## 5. Verifikasi

Jalankan `/verify`. Minimal: build menunjukkan rute `ƒ` (data per request) atau `○`; `curl` memperlihatkan data di HTML; ID tak dikenal → 404; tambah kasus di `e2e/`.
